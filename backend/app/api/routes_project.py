from fastapi import APIRouter

from app.db import get_session, init_db
from app.schemas.project import HeaderMappingRequest, ProjectScanResponse
from app.services.segy_service import save_header_mapping, scan_project_headers

router = APIRouter(prefix="/project", tags=["project"])


@router.post("/{project_id}/scan", response_model=ProjectScanResponse)
def project_scan(project_id: str) -> ProjectScanResponse:
    result = scan_project_headers(project_id)
    return ProjectScanResponse(**result)


@router.post("/{project_id}/header-mapping")
def set_header_mapping(project_id: str, request: HeaderMappingRequest) -> dict[str, str]:
    init_db()
    with get_session() as db:
        save_header_mapping(db, project_id, request.inlineByte, request.crosslineByte)
    return {"status": "ok"}
