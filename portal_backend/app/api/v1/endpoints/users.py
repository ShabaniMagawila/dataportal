from fastapi import APIRouter, Depends, HTTPException, Form
from sqlalchemy import text
from app.api import deps
from app.services.gis_service import engine
from typing import List

router = APIRouter()

@router.get("/me")
async def get_me(current_user: dict = Depends(deps.get_current_user)):
    return current_user

@router.get("/")
async def list_users(current_user: dict = Depends(deps.get_current_admin_user)):
    if current_user.get('role') != 'superadmin':
        raise HTTPException(status_code=403, detail="Only Superadmin can view user list")
    
    query = text("SELECT id, username, email, organization, sector, role, created_at FROM users ORDER BY created_at DESC")
    with engine.connect() as conn:
        result = conn.execute(query)
        users = [dict(row._mapping) for row in result]
    return users

@router.patch("/{user_id}/role")
async def update_user_role(
    user_id: int,
    role: str = Form(...), # superadmin, admin
    current_user: dict = Depends(deps.get_current_admin_user)
):
    if current_user.get('role') != 'superadmin':
        raise HTTPException(status_code=403, detail="Only Superadmin can change roles")
    
    query = text("UPDATE users SET role = :role WHERE id = :id")
    with engine.begin() as conn:
        conn.execute(query, {'role': role, 'id': user_id})
    return {"id": user_id, "role": role}

@router.post("/seed-master")
async def seed_master_superadmin():
    # Helper to ensure Shaban exists with core permissions
    from app.core import security
    insert_query = text("""
        INSERT INTO users (username, email, hashed_password, organization, sector, role, is_admin, is_active, created_at)
        VALUES (:username, :email, :password, :org, :sector, 'superadmin', TRUE, TRUE, NOW())
        ON CONFLICT (email) DO UPDATE SET role = 'superadmin'
    """)
    
    with engine.begin() as conn:
        conn.execute(insert_query, {
            'username': 'shaban_magawila',
            'email': 'info@ogctz.org',
            'password': security.get_password_hash('ogctz2024'), # You should change this after first login
            'org': 'OpenGeoCity Tanzania',
            'sector': 'Private'
        })
    return {"message": "Master Superadmin Shaban Magawila seeded/updated"}
