from pydantic import BaseModel


class UploadInitRequest(BaseModel):
    fileName: str
    fileSize: int
    chunkSize: int


class UploadInitResponse(BaseModel):
    uploadId: str
    totalChunks: int


class UploadStatusResponse(BaseModel):
    uploadId: str
    receivedChunks: list[int]


class UploadCompleteRequest(BaseModel):
    uploadId: str


class UploadCompleteResponse(BaseModel):
    projectId: str
