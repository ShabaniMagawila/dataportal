from sqlalchemy import Column, Integer, String, DateTime, Text
from sqlalchemy.sql import func
from app.core.database import Base

class DatasetMetadata(Base):
    __tablename__ = "dataset_metadata"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False) # Human readable name
    slug = Column(String, unique=True, index=True, nullable=False) # URL safe name / table name
    description = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    schema_info = Column(Text) # JSON string or description of columns
    table_name = Column(String, nullable=False) # The actual table in PostGIS
