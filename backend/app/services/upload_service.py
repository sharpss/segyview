from hashlib import sha256
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException
from sqlmodel import Session, select

from app.config import settings
from app.models import Project, UploadSession

UPLOAD_ROOT = settings.data_dir / "uploads"
PROJECT_ROOT = settings.data_dir / "projects"


def create_upload_session(db: Session, file_name: str, file_size: int, chunk_size: int) -> UploadSession:
    total_chunks = (file_size + chunk_size - 1) // chunk_size
    session = UploadSession(
        file_name=file_name,
        file_size=file_size,
        chunk_size=chunk_size,
        total_chunks=total_chunks,
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


def save_chunk(db: Session, upload_id: str, chunk_index: int, chunk_hash: str, chunk_bytes: bytes) -> None:
    upload = db.exec(select(UploadSession).where(UploadSession.upload_id == upload_id)).one_or_none()
    if upload is None:
        raise HTTPException(status_code=404, detail="upload not found")
    if not (0 <= chunk_index < upload.total_chunks):
        raise HTTPException(status_code=400, detail="invalid chunk index")

    real_hash = sha256(chunk_bytes).hexdigest()
    if real_hash != chunk_hash:
        raise HTTPException(status_code=400, detail="chunk hash mismatch")

    target_dir = UPLOAD_ROOT / upload_id
    target_dir.mkdir(parents=True, exist_ok=True)
    part_path = target_dir / f"{chunk_index}.part"

    if part_path.exists() and sha256(part_path.read_bytes()).hexdigest() == chunk_hash:
        return

    part_path.write_bytes(chunk_bytes)


def get_received_chunks(upload_id: str) -> list[int]:
    target_dir = UPLOAD_ROOT / upload_id
    if not target_dir.exists():
        return []
    return sorted(int(p.stem) for p in target_dir.glob("*.part"))


def complete_upload(db: Session, upload_id: str) -> str:
    upload = db.exec(select(UploadSession).where(UploadSession.upload_id == upload_id)).one_or_none()
    if upload is None:
        raise HTTPException(status_code=404, detail="upload not found")

    received = get_received_chunks(upload_id)
    expected = list(range(upload.total_chunks))
    if received != expected:
        raise HTTPException(status_code=400, detail="chunks missing")

    project_id = str(uuid4())
    project_dir = PROJECT_ROOT / project_id
    project_dir.mkdir(parents=True, exist_ok=True)
    segy_path = project_dir / upload.file_name

    with segy_path.open("wb") as out:
        for idx in expected:
            out.write((UPLOAD_ROOT / upload_id / f"{idx}.part").read_bytes())

    db.add(Project(project_id=project_id, file_name=upload.file_name, segy_path=str(segy_path)))
    db.commit()
    return project_id
