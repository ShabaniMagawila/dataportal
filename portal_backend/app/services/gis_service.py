import geopandas as gpd
import pandas as pd
from app.core.database import db
from app.core.config import settings
from sqlalchemy import create_engine, text
from geoalchemy2 import Geometry
import uuid
import os
import shutil
import json
import re
from fastapi import UploadFile

# We still need a sqlalchemy engine just for GeoPandas GIS operations
# (GeoPandas doesn't natively support Prisma yet)
engine = create_engine(settings.DATABASE_URL.replace("host.docker.internal", "localhost") if "localhost" in settings.DATABASE_URL else settings.DATABASE_URL)

class GISService:
    def _slugify(self, text: str):
        # Convert to lowercase, replace non-alphanumeric with underscore
        text = text.lower()
        text = re.sub(r'[^a-z0-9]', '_', text)
        # Remove consecutive underscores
        text = re.sub(r'_+', '_', text)
        return text.strip('_')

    async def import_geodata(self, file: UploadFile, name: str, description: str, source_org: str = "Ministry", sector: str = "Government", uploader_id: int = None):
        # Save temp file
        temp_dir = "temp_uploads"
        os.makedirs(temp_dir, exist_ok=True)
        file_path = os.path.join(temp_dir, f"{uuid.uuid4()}_{file.filename}")
        
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        try:
            # Read with geopandas
            gdf = gpd.read_file(file_path, engine='pyogrio')
            
            # Reproject to WGS84 (EPSG:4326)
            if gdf.crs is not None:
                gdf = gdf.to_crs(epsg=4326)
            else:
                gdf.set_crs(epsg=4326, inplace=True)

            # Prepare table name
            slug = self._slugify(name)
            table_name = f"geo_{slug}_{uuid.uuid4().hex[:8]}"
            
            # Step 1: Create the table structure manually
            cols = [f'"{c}" TEXT' for c in gdf.columns if c != gdf.geometry.name]
            create_query = f'CREATE TABLE "{table_name}" (id SERIAL PRIMARY KEY, {", ".join(cols)})'
            
            with engine.begin() as conn:
                conn.execute(text(create_query))
                # Add geometry column
                conn.execute(text(f"SELECT AddGeometryColumn('{table_name}', 'geometry', 4326, 'GEOMETRY', 2)"))
                
                # Step 2: Insert data row by row
                for _, row in gdf.iterrows():
                    data = row.drop(labels=[gdf.geometry.name]).to_dict()
                    wkt = row.geometry.wkt
                    
                    col_names = ', '.join([f'"{c}"' for c in data.keys()])
                    placeholders = ', '.join([f':{c}' for c in data.keys()])
                    
                    insert_query = f"INSERT INTO {table_name} ({col_names}, geometry) VALUES ({placeholders}, ST_GeomFromText(:_wkt, 4326))"
                    params = {**{k: str(v) for k, v in data.items()}, "_wkt": wkt}
                    
                    conn.execute(text(insert_query), params)
            
            # Detect primary geometry type
            geom_type = "Point"
            if not gdf.empty:
                g_type = str(gdf.geometry.iloc[0].geom_type)
                if "Polygon" in g_type: geom_type = "Polygon"
                elif "Line" in g_type or "String" in g_type: geom_type = "Line"
                else: geom_type = "Point"

            # Create metadata entry using Raw SQL
            # PERFORMANCE: Add Spatial Index (GIST) for rapid lookups and clustering
            with engine.begin() as conn:
                conn.execute(text(f'CREATE INDEX "idx_{table_name}_geom" ON "{table_name}" USING GIST(geometry)'))
                conn.execute(text(f'ANALYZE "{table_name}"'))
            
            ensure_queries = [
                "ALTER TABLE dataset_metadata ADD COLUMN IF NOT EXISTS geom_type TEXT DEFAULT 'Polygon';",
                "ALTER TABLE dataset_metadata ADD COLUMN IF NOT EXISTS source_org TEXT DEFAULT 'Ministry';",
                "ALTER TABLE dataset_metadata ADD COLUMN IF NOT EXISTS sector TEXT DEFAULT 'Government';",
                "ALTER TABLE dataset_metadata ADD COLUMN IF NOT EXISTS uploader_id INTEGER;",
                "ALTER TABLE dataset_metadata ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending';",
                "ALTER TABLE dataset_metadata ADD COLUMN IF NOT EXISTS rejection_message TEXT;"
            ]
            
            insert_metadata_query = text("""
                INSERT INTO dataset_metadata (name, slug, description, source_org, sector, uploader_id, status, table_name, geom_type, schema_info, created_at, updated_at)
                VALUES (:name, :slug, :description, :source_org, :sector, :uploader_id, 'pending', :table_name, :geom_type, :schema_info, NOW(), NOW())
            """)
            
            with engine.begin() as conn:
                for q in ensure_queries:
                    try:
                        conn.execute(text(q))
                    except:
                        pass

                conn.execute(insert_metadata_query, {
                    'name': name,
                    'slug': slug,
                    'description': description,
                    'source_org': source_org,
                    'sector': sector,
                    'uploader_id': uploader_id,
                    'table_name': table_name,
                    'geom_type': geom_type,
                    'schema_info': json.dumps(gdf.columns.tolist())
                })
                
                dataset = {
                    'name': name,
                    'slug': slug,
                    'description': description,
                    'source_org': source_org,
                    'sector': sector,
                    'status': 'pending',
                    'uploader_id': uploader_id,
                    'table_name': table_name,
                    'geom_type': geom_type
                }
            
            return dataset
        finally:
            if os.path.exists(file_path):
                os.remove(file_path)

    async def get_features(self, table_name: str, simplify: float = 0.0001):
        try:
            # PERFORMANCE: ST_SimplifyPreserveTopology significantly reduces JSON size for web preview
            query = f"""
                SELECT jsonb_build_object(
                    'type',     'FeatureCollection',
                    'features', jsonb_agg(features.feature)
                )
                FROM (
                  SELECT jsonb_build_object(
                    'type',       'Feature',
                    'geometry',   ST_AsGeoJSON(ST_SimplifyPreserveTopology(geometry, :simplify))::jsonb,
                    'properties', to_jsonb(inputs) - 'geometry'
                  ) AS feature
                  FROM (SELECT * FROM "{table_name}") AS inputs
                ) AS features;
            """
            with engine.connect() as conn:
                result = conn.execute(text(query), {"simplify": simplify})
                geojson_data = result.scalar()
                
            return geojson_data
        except Exception as e:
            import traceback
            traceback.print_exc()
            raise e

    async def delete_dataset(self, table_name: str):
        try:
            print(f"DEBUG: Dropping table {table_name}")
            drop_query = text(f'DROP TABLE IF EXISTS "{table_name}"')
            with engine.begin() as conn:
                conn.execute(drop_query)
            return True
        except Exception as e:
            print(f"DELETE TABLE ERROR: {str(e)}")
            raise e

    async def export_dataset(self, table_name: str, slug: str, format: str = 'geojson'):
        try:
            print(f"DEBUG: Starting multi-format export ({format}) for table {table_name}")
            temp_dir = "temp_downloads"
            os.makedirs(temp_dir, exist_ok=True)
            
            # Use raw SQL to fetch everything including GeoJSON geometry
            query = text(f'SELECT *, ST_AsGeoJSON(geometry) as _geojson FROM "{table_name}"')
            
            with engine.connect() as conn:
                result = conn.execute(query)
                rows = [dict(row._mapping) for row in result]
            
            if not rows:
                raise Exception("Dataset is empty")

            from shapely.geometry import shape
            for row in rows:
                if row['_geojson']:
                    row['geometry'] = shape(json.loads(row['_geojson']))
                del row['_geojson']
            
            gdf = gpd.GeoDataFrame(rows, geometry='geometry', crs="EPSG:4326")
            
            # Determine driver and extension
            ext = 'json'
            driver = 'GeoJSON'
            if format == 'shp':
                ext = 'shp'
                driver = 'ESRI Shapefile'
            elif format == 'gpkg':
                ext = 'gpkg'
                driver = 'GPKG'
            elif format == 'csv':
                ext = 'csv'
                driver = 'CSV'
            elif format == 'xlsx':
                ext = 'xlsx'
                driver = 'Excel'
            
            base_filename = f"{slug}_{uuid.uuid4().hex[:8]}"
            export_path = os.path.join(temp_dir, f"{base_filename}.{ext}")
            
            # Save the file
            if format == 'xlsx':
                # Excel doesn't like complex geometry objects, so we keep attributes
                df = pd.DataFrame(gdf.drop(columns='geometry'))
                df.to_excel(export_path, index=False)
            else:
                gdf.to_file(export_path, driver=driver, engine='pyogrio')
            
            # For Shapefiles, we MUST zip all related files (.shx, .dbf, etc)
            if format == 'shp':
                import zipfile
                zip_path = os.path.join(temp_dir, f"{base_filename}.zip")
                with zipfile.ZipFile(zip_path, 'w') as zipf:
                    for f in os.listdir(temp_dir):
                        if f.startswith(base_filename):
                            zipf.write(os.path.join(temp_dir, f), f)
                return zip_path
            
            return export_path
        except Exception as e:
            print(f"EXPORT ERROR: {str(e)}")
            import traceback
            traceback.print_exc()
            raise e
