from pydantic import BaseModel


class ProjectScanResponse(BaseModel):
    inlineByte: int
    crosslineByte: int
    dtMicros: int
    sampleCount: int
    confidence: float


class HeaderMappingRequest(BaseModel):
    inlineByte: int
    crosslineByte: int
