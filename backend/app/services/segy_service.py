from sqlmodel import Session

from app.models import HeaderMapping


def scan_project_headers(project_path: str) -> dict[str, float | int]:
    return {
        "inlineByte": 189,
        "crosslineByte": 193,
        "dtMicros": 2000,
        "sampleCount": 3000,
        "confidence": 0.8,
    }


def save_header_mapping(db: Session, project_id: str, inline_byte: int, crossline_byte: int) -> None:
    row = HeaderMapping(project_id=project_id, inline_byte=inline_byte, crossline_byte=crossline_byte)
    db.merge(row)
    db.commit()
