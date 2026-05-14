from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from fastapi.responses import JSONResponse, FileResponse
from sqlalchemy import text
from app.core.database import db
from app.api import deps
from prisma.models import User, DatasetMetadata
from app.services.gis_service import GISService
import json

router = APIRouter()

@router.get("/")
async def list_datasets(
    public: bool = False,
    current_user: dict = Depends(deps.get_current_user_optional)
):
    # SELF-HEALING: Ensure columns exist
    ensure_queries = [
        "ALTER TABLE dataset_metadata ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT TRUE;",
        "ALTER TABLE dataset_metadata ADD COLUMN IF NOT EXISTS geom_type TEXT DEFAULT 'Polygon';",
        "ALTER TABLE dataset_metadata ADD COLUMN IF NOT EXISTS source_org TEXT DEFAULT 'Ministry';",
        "ALTER TABLE dataset_metadata ADD COLUMN IF NOT EXISTS sector TEXT DEFAULT 'Government';",
        "ALTER TABLE dataset_metadata ADD COLUMN IF NOT EXISTS uploader_id INTEGER;",
        "ALTER TABLE dataset_metadata ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending';",
        "ALTER TABLE dataset_metadata ADD COLUMN IF NOT EXISTS rejection_message TEXT;"
    ]
    
    from app.services.gis_service import engine
    with engine.begin() as conn:
        for q in ensure_queries:
            try:
                conn.execute(text(q))
            except:
                pass
        
        if public:
            # Public only sees Approved datasets
            query = text("SELECT * FROM dataset_metadata WHERE is_public = TRUE AND status = 'approved' ORDER BY created_at DESC")
            result = conn.execute(query)
        else:
            if not current_user:
                 raise HTTPException(status_code=401, detail="Authentication required for admin view")
            
            role = current_user.get('role', 'admin')
            user_id = current_user.get('id')
            
            if role == 'superadmin':
                # Superadmin sees everything
                query = text("SELECT * FROM dataset_metadata ORDER BY created_at DESC")
                result = conn.execute(query)
            else:
                # Regular admin only sees their own
                query = text("SELECT * FROM dataset_metadata WHERE uploader_id = :u_id ORDER BY created_at DESC")
                result = conn.execute(query, {'u_id': user_id})
        
        datasets = [dict(row._mapping) for row in result]
        
    return datasets

@router.patch("/{slug}/toggle-visibility")
async def toggle_dataset_visibility(
    slug: str,
    current_user: dict = Depends(deps.get_current_admin_user)
):
    # Fetch current state via Raw SQL since client is out of sync
    query_fetch = text('SELECT is_public FROM dataset_metadata WHERE slug = :slug')
    query_update = text('UPDATE dataset_metadata SET is_public = :new_val WHERE slug = :slug')
    
    from app.services.gis_service import engine
    with engine.begin() as conn:
        res = conn.execute(query_fetch, {'slug': slug})
        row = res.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Dataset not found")
        
        new_val = not row[0]
        conn.execute(query_update, {'slug': slug, 'new_val': new_val})
        
    return {"slug": slug, "is_public": new_val}

@router.post("/upload")
async def upload_dataset(
    name: str = Form(...),
    description: str = Form(None),
    file: UploadFile = File(...),
    current_user: dict = Depends(deps.get_current_admin_user)
):
    gis_service = GISService()
    try:
        # Pass the current user's organization, sector, and ID
        org = current_user.get('organization', 'Ministry')
        sector = current_user.get('sector', 'Government')
        user_id = current_user.get('id')
        
        dataset = await gis_service.import_geodata(
            file, name, description, 
            source_org=org, sector=sector, uploader_id=user_id
        )
        return {"message": "Dataset uploaded successfully", "dataset": dataset}
    except Exception as e:
        import traceback
        traceback.print_exc() # This will show the error in your terminal
        raise HTTPException(status_code=400, detail=str(e))

@router.patch("/{slug}/status")
async def update_dataset_status(
    slug: str,
    status: str = Form(...), # approved, rejected, pending
    message: str = Form(None), # Optional feedback
    current_user: dict = Depends(deps.get_current_admin_user)
):
    if current_user.get('role') != 'superadmin':
        raise HTTPException(status_code=403, detail="Only Superadmin can verify datasets")
    
    from app.services.gis_service import engine
    query = text("UPDATE dataset_metadata SET status = :status, rejection_message = :msg WHERE slug = :slug")
    with engine.begin() as conn:
        conn.execute(query, {'status': status, 'msg': message, 'slug': slug})
    return {"slug": slug, "status": status, "message": message}

@router.get("/{slug}/features")
async def get_dataset_features(
    slug: str,
    current_user: dict = Depends(deps.get_current_user_optional)
):
    from app.services.gis_service import engine
    query = text("SELECT * FROM dataset_metadata WHERE slug = :slug")
    with engine.begin() as conn:
        res = conn.execute(query, {'slug': slug})
        dataset = res.fetchone()
    
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    
    # PRIVACY CHECK
    ds = dict(user_mapping := dataset._mapping)
    is_public = ds.get('is_public', True)
    status = ds.get('status', 'pending')
    uploader_id = ds.get('uploader_id')
    
    # Allow if:
    # 1. It's public AND approved
    # 2. OR user is superadmin
    # 3. OR user is the uploader
    
    role = current_user.get('role') if current_user else None
    uid = current_user.get('id') if current_user else None
    
    authorized = False
    if is_public and status == 'approved':
        authorized = True
    elif role == 'superadmin':
        authorized = True
    elif uid and uid == uploader_id:
        authorized = True
    
    if not authorized:
         raise HTTPException(status_code=403, detail="Access denied to this private/pending dataset")
    
    gis_service = GISService()
    features = await gis_service.get_features(ds.get('table_name'))
    return JSONResponse(content=features)

@router.get("/{slug}/download")
async def download_dataset(
    slug: str, 
    format: str = 'geojson',
    current_user: dict = Depends(deps.get_current_user_optional)
):
    from app.services.gis_service import engine
    query = text("SELECT * FROM dataset_metadata WHERE slug = :slug")
    with engine.begin() as conn:
        res = conn.execute(query, {'slug': slug})
        dataset = res.fetchone()
    
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    
    ds = dict(dataset._mapping)
    
    # PRIVACY CHECK SAME AS ABOVE
    authorized = False
    if ds.get('is_public') and ds.get('status') == 'approved':
        authorized = True
    elif current_user and current_user.get('role') == 'superadmin':
        authorized = True
    elif current_user and current_user.get('id') == ds.get('uploader_id'):
        authorized = True
        
    if not authorized:
         raise HTTPException(status_code=403, detail="Access denied to this private/pending dataset")
    
    gis_service = GISService()
    file_path = await gis_service.export_dataset(ds.get('table_name'), ds.get('slug'), format)
    
    # Determine the correct extension and media type for the response
    ext = 'json'
    m_type = 'application/json'
    if format == 'shp':
        ext = 'zip'
        m_type = 'application/zip'
    elif format == 'gpkg':
        ext = 'gpkg'
        m_type = 'application/geopackage+sqlite3'
    elif format == 'csv':
        ext = 'csv'
        m_type = 'text/csv'
    elif format == 'xlsx':
        ext = 'xlsx'
        m_type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    
    return FileResponse(
        path=file_path,
        filename=f"{dataset.slug}.{ext}",
        media_type=m_type
    )

@router.delete("/{slug}")
async def delete_dataset(
    slug: str,
    current_user: dict = Depends(deps.get_current_admin_user)
):
    dataset = await db.datasetmetadata.find_unique(where={'slug': slug})
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    
    gis_service = GISService()
    try:
        # 1. Drop the PostGIS table
        await gis_service.delete_dataset(dataset.table_name)
        # 2. Delete the Metadata record
        await db.datasetmetadata.delete(where={'slug': slug})
        return {"message": "Dataset deleted successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete: {str(e)}")
