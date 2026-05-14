from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from app.core import security
from app.core.database import db
from app.core.config import settings
from pydantic import BaseModel, EmailStr

router = APIRouter()

class UserCreate(BaseModel):
    username: str
    email: EmailStr
    password: str
    organization: str = "Ministry"
    sector: str = "Government"

class Token(BaseModel):
    access_token: str
    token_type: str

@router.post("/register", response_model=Token)
async def register(user_in: UserCreate):
    # SELF-HEALING: Ensure organization, sector, role columns exist
    from app.services.gis_service import engine
    from sqlalchemy import text
    with engine.begin() as conn:
        try:
            conn.execute(text('ALTER TABLE users ADD COLUMN IF NOT EXISTS organization TEXT DEFAULT \'Ministry\';'))
            conn.execute(text('ALTER TABLE users ADD COLUMN IF NOT EXISTS sector TEXT DEFAULT \'Government\';'))
            conn.execute(text('ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT DEFAULT \'admin\';'))
        except:
            pass

    user_check_query = text('SELECT id FROM users WHERE username = :username OR email = :email')
    with engine.begin() as conn:
        res = conn.execute(user_check_query, {'username': user_in.username, 'email': user_in.email})
        existing = res.fetchone()
        if existing:
            raise HTTPException(status_code=400, detail="Username or email already registered")
        
        insert_query = text("""
            INSERT INTO users (username, email, hashed_password, organization, sector, role, is_admin, is_active, created_at)
            VALUES (:username, :email, :password, :org, :sector, :role, TRUE, TRUE, NOW())
            RETURNING id
        """)
        
        result = conn.execute(insert_query, {
            'username': user_in.username,
            'email': user_in.email,
            'password': security.get_password_hash(user_in.password),
            'org': user_in.organization,
            'sector': user_in.sector,
            'role': 'admin' # All new users start as admin
        })
        new_user_id = result.scalar()
    
    access_token = security.create_access_token(subject=str(new_user_id))
    return {"access_token": access_token, "token_type": "bearer"}

@router.post("/login", response_model=Token)
async def login(form_data: OAuth2PasswordRequestForm = Depends()):
    from app.services.gis_service import engine
    from sqlalchemy import text
    import traceback
    
    # SELF-HEALING: Ensure the users table has all required columns
    with engine.begin() as conn:
        try:
            conn.execute(text('ALTER TABLE users ADD COLUMN IF NOT EXISTS organization TEXT DEFAULT \'Ministry\';'))
            conn.execute(text('ALTER TABLE users ADD COLUMN IF NOT EXISTS sector TEXT DEFAULT \'Government\';'))
            conn.execute(text('ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT DEFAULT \'admin\';'))
        except:
            pass
    
    try:
        query = text("SELECT id, username, hashed_password FROM users WHERE username = :username OR email = :username")
        with engine.begin() as conn:
            result = conn.execute(query, {'username': form_data.username})
            user = result.fetchone()
            
        # SELF-HEALING: Create Shaban if he doesn't exist and email matches
        if not user and form_data.username == 'info@ogctz.org':
            print("AUTO-HEAL: Creating Master Superadmin Shaban Magawila...")
            insert_master = text("""
                INSERT INTO users (username, email, hashed_password, organization, sector, role, is_admin, is_active, created_at)
                VALUES ('shaban_magawila', 'info@ogctz.org', :pass, 'OpenGeoCity Tanzania', 'Private', 'superadmin', TRUE, TRUE, NOW())
                RETURNING id, username, hashed_password
            """)
            with engine.begin() as conn:
                res = conn.execute(insert_master, {'pass': security.get_password_hash(form_data.password)})
                user = res.fetchone()

        if not user:
            print(f"DEBUG: User not found for username: {form_data.username}")
            raise HTTPException(status_code=401, detail="User not found")
            
        if not security.verify_password(form_data.password, user.hashed_password):
            print(f"DEBUG: Password mismatch for user: {form_data.username}")
            raise HTTPException(status_code=401, detail="Incorrect password")
        
        access_token = security.create_access_token(subject=str(user.id))
        return {"access_token": access_token, "token_type": "bearer"}
    except HTTPException as e:
        raise e
    except Exception as e:
        print(f"CRITICAL LOGIN ERROR: {str(e)}")
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))
