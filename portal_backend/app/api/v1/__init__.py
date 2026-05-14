from fastapi import APIRouter
from app.api.v1.endpoints import datasets, auth, users

router = APIRouter()
router.include_router(datasets.router, prefix="/datasets", tags=["datasets"])
router.include_router(auth.router, prefix="/auth", tags=["auth"])
router.include_router(users.router, prefix="/users", tags=["users"])
