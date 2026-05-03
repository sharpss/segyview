from datetime import datetime
from uuid import uuid4

from sqlmodel import Field, SQLModel


class UploadSession(SQLModel, table=True):
    upload_id: str = Field(default_factory=lambda: str(uuid4()), primary_key=True)
    file_name: str
    file_size: int
    chunk_size: int
    total_chunks: int
    created_at: datetime = Field(default_factory=datetime.utcnow)


class Project(SQLModel, table=True):
    project_id: str = Field(primary_key=True)
    file_name: str
    segy_path: str
    created_at: datetime = Field(default_factory=datetime.utcnow)


class HeaderMapping(SQLModel, table=True):
    project_id: str = Field(primary_key=True)
    inline_byte: int
    crossline_byte: int
