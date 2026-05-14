# Geodata Portal Backend

This is the backend for the Geodata Portal, built with FastAPI and PostGIS.

## Features
- **PostGIS Integration**: Stores spatial data as native geometry types.
- **Dynamic API**: Automatically handles querying for any uploaded dataset via `/api/v1/datasets/{slug}/features`.
- **Administrative Upload**: Admins can upload GeoJSON, Shapefiles, or KML files.

## Getting Started

### Prerequisites
- Docker and Docker Compose

### Running the Application
1. Navigate to the `portal_backend` directory.
2. Run:
   ```bash
   docker-compose up --build
   ```
3. The API will be available at `http://localhost:8000`.
4. Interactive documentation (Swagger) is at `http://localhost:8000/docs`.

## Key Endpoints
- `GET /api/v1/datasets/`: List all available geodatasets.
- `POST /api/v1/datasets/upload`: Upload a new geodataset (Form data: `name`, `description`, `file`).
- `GET /api/v1/datasets/{slug}/features`: Get GeoJSON features for a specific dataset.

## Logic for Dynamic Endpoints
When a dataset is uploaded:
1. It is converted to a Geodataframe.
2. A new table is created in PostGIS specifically for this dataset.
3. A record is added to the `dataset_metadata` table.
4. The feature endpoint queries the specific table dynamically based on the slug.
