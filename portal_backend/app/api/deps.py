from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import jwt, JWTError
from app.core.config import settings
from app.core.database import db
from prisma.models import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"/api/v1/auth/login")

async def get_current_user(token: str = Depends(oauth2_scheme)):
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    
    from sqlalchemy import text
    from app.services.gis_service import engine
    query = text("SELECT * FROM users WHERE id = :id")
    with engine.connect() as conn:
        result = conn.execute(query, {"id": int(user_id)})
        user = result.fetchone()
        
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    return dict(user._mapping)

def get_current_admin_user(current_user: dict = Depends(get_current_user)):
    if not current_user.get('is_admin'):
        raise HTTPException(status_code=403, detail="The user doesn't have enough privileges")
    return current_user

async def get_current_user_optional(token: str = Depends(OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False))):
    if not token:
        return None
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user_id = payload.get("sub")
        if not user_id: return None
        
        from sqlalchemy import text
        from app.services.gis_service import engine
        query = text("SELECT * FROM users WHERE id = :id")
        with engine.connect() as conn:
            result = conn.execute(query, {"id": int(user_id)})
            user = result.fetchone()
        return dict(user._mapping) if user else None
    except:
        return None
