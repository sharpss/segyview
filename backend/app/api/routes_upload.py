import asyncio

from fastapi import APIRouter, File, Form, UploadFile

from app.db import get_session, init_db
from app.schemas.upload import (
    UploadCompleteRequest,
    UploadCompleteResponse,
    UploadInitRequest,
    UploadInitResponse,
    UploadStatusResponse,
)
from app.services.precompute_service import PrecomputeService
from app.services.upload_service import complete_upload, create_upload_session, get_received_chunks, save_chunk
from app.ws.hub import hub

router = APIRouter(prefix="/upload", tags=["upload"])


@router.post("/init", response_model=UploadInitResponse)
def upload_init(request: UploadInitRequest) -> UploadInitResponse:
    init_db()
    with get_session() as db:
        session = create_upload_session(db, request.fileName, request.fileSize, request.chunkSize)
    return UploadInitResponse(uploadId=session.upload_id, totalChunks=session.total_chunks)


@router.post("/chunk")
def upload_chunk(
    uploadId: str = Form(...),
    chunkIndex: int = Form(...),
    chunkHash: str = Form(...),
    chunk: UploadFile = File(...),
) -> dict[str, str]:
    init_db()
    payload = chunk.file.read()
    with get_session() as db:
        save_chunk(db, uploadId, chunkIndex, chunkHash, payload)
    return {"status": "ok"}


@router.get("/status", response_model=UploadStatusResponse)
def upload_status(uploadId: str) -> UploadStatusResponse:
    return UploadStatusResponse(uploadId=uploadId, receivedChunks=get_received_chunks(uploadId))


async def _broadcast_progress(project_id: str, payload: dict) -> None:
    await hub.broadcast(project_id, payload)


@router.post("/complete", response_model=UploadCompleteResponse)
async def upload_complete(request: UploadCompleteRequest) -> UploadCompleteResponse:
    init_db()
    with get_session() as db:
        project_id = complete_upload(db, request.uploadId)

    service = PrecomputeService(progress_callback=lambda payload: _broadcast_progress(project_id, payload))
    asyncio.create_task(service.run(project_id))
    return UploadCompleteResponse(projectId=project_id)
