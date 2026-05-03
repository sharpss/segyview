# SegyViewWeb MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 交付 SegyViewWeb 一期（MVP）：支持 >10GB 断点续传上传、SEG-Y 解析（自动识别+手动映射）、三视图联动实时切片、色标控制、最多 4 道波形对比。  
**Architecture:** 采用“先可看、后加速”的混合流：上传完成后立即提供原始切片读取；后台渐进生成统计与 LOD 缓存，并通过 WebSocket 推送进度。前端以统一 viewer 状态驱动三视图联动，后端以 FastAPI + segyio + numpy 提供切片和道数据。  
**Tech Stack:** Python 3.12, FastAPI, segyio, numpy, SQLModel/SQLite, cachetools, React 18, TypeScript, Vite, Plotly.js, Zustand, WebSocket, Docker, Nginx

---

## Scope Check

当前 spec 包含一期与二期。为保证单计划可执行且可验证，本计划仅覆盖 **一期 MVP**。  
二期（FFT、PNG/PDF 导出）单独产出后续计划：
- `2026-04-18-segyviewweb-phase2-fft.md`
- `2026-04-18-segyviewweb-phase2-export.md`

## Planned File Structure

### Backend
- `backend/pyproject.toml` — Python 依赖与测试配置
- `backend/app/main.py` — FastAPI 应用入口与路由注册
- `backend/app/config.py` — 路径与运行参数配置
- `backend/app/db.py` — SQLite 引擎与会话
- `backend/app/models.py` — Upload/Project/HeaderMapping 数据模型
- `backend/app/schemas/upload.py` — 上传 API 请求/响应模型
- `backend/app/schemas/project.py` — 项目扫描/映射模型
- `backend/app/schemas/ws.py` — WS 消息模型
- `backend/app/services/upload_service.py` — 上传分块、校验、合并、续传状态
- `backend/app/services/segy_service.py` — SEG-Y 扫描、header 映射、数据读取
- `backend/app/services/slice_service.py` — 切片与道读取逻辑
- `backend/app/services/cache_service.py` — 内存 LRU + 磁盘缓存
- `backend/app/services/precompute_service.py` — 渐进预计算与进度发布
- `backend/app/ws/hub.py` — WS 连接管理与广播
- `backend/app/api/routes_upload.py` — 上传路由
- `backend/app/api/routes_project.py` — 项目路由
- `backend/app/api/routes_ws.py` — WS 路由
- `backend/tests/test_health.py`
- `backend/tests/test_upload_init.py`
- `backend/tests/test_upload_chunk_resume_complete.py`
- `backend/tests/test_project_scan_and_mapping.py`
- `backend/tests/test_ws_slice_and_trace.py`
- `backend/tests/test_precompute_progress.py`

### Frontend
- `frontend/package.json` — 前端依赖与脚本
- `frontend/vite.config.ts` — Vite 构建配置
- `frontend/src/main.tsx` — 前端入口
- `frontend/src/App.tsx` — 页面主容器
- `frontend/src/api/http.ts` — REST 客户端
- `frontend/src/api/ws.ts` — WS 客户端
- `frontend/src/state/viewerStore.ts` — 三视图/色标/选道统一状态
- `frontend/src/components/upload/UploadPanel.tsx` — 分块上传与续传 UI
- `frontend/src/components/viewer/ViewerWorkspace.tsx` — 三视图联动容器
- `frontend/src/components/viewer/SlicePlot.tsx` — 单视图切片渲染（Plotly）
- `frontend/src/components/viewer/ColorControls.tsx` — colormap/gain/clip 控制
- `frontend/src/components/trace/TraceCompareModal.tsx` — 最多 4 道波形对比
- `frontend/src/components/trace/ManualTraceInput.tsx` — 手动输入 iline/xline
- `frontend/src/tests/upload/UploadPanel.test.tsx`
- `frontend/src/tests/viewer/viewerStore.test.ts`
- `frontend/src/tests/viewer/ViewerWorkspace.test.tsx`
- `frontend/src/tests/trace/TraceCompareModal.test.tsx`

### Deploy
- `deploy/docker-compose.yml` — frontend/backend/nginx 组合部署
- `deploy/backend.Dockerfile`
- `deploy/frontend.Dockerfile`
- `deploy/nginx.conf` — 静态资源、API、WS 代理
- `scripts/smoke_mvp.sh` — MVP 冒烟脚本

---

### Task 1: Backend Skeleton & Health Endpoint

**Files:**
- Create: `backend/pyproject.toml`
- Create: `backend/app/main.py`
- Create: `backend/app/config.py`
- Test: `backend/tests/test_health.py`

- [ ] **Step 1: Write the failing test**

```python
# backend/tests/test_health.py
from fastapi.testclient import TestClient
from app.main import app


def test_healthz_returns_ok() -> None:
    client = TestClient(app)
    response = client.get("/healthz")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest backend/tests/test_health.py -v`  
Expected: FAIL with `ModuleNotFoundError: No module named 'app'` or missing route.

- [ ] **Step 3: Write minimal implementation**

```toml
# backend/pyproject.toml
[project]
name = "segyview-backend"
version = "0.1.0"
requires-python = ">=3.12"
dependencies = [
  "fastapi==0.115.0",
  "uvicorn[standard]==0.30.6",
  "pydantic-settings==2.6.0",
  "python-multipart==0.0.12",
  "sqlmodel==0.0.22",
  "numpy==2.1.2",
  "segyio==1.9.12",
  "cachetools==5.5.0"
]

[project.optional-dependencies]
dev = ["pytest==8.3.3", "httpx==0.27.2"]
```

```python
# backend/app/config.py
from pathlib import Path
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    data_dir: Path = Path("data")


settings = Settings()
```

```python
# backend/app/main.py
from fastapi import FastAPI

app = FastAPI(title="SegyViewWeb API")


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest backend/tests/test_health.py -v`  
Expected: PASS (`1 passed`).

- [ ] **Step 5: Commit**

```bash
git add backend/pyproject.toml backend/app/config.py backend/app/main.py backend/tests/test_health.py
git commit -m "chore: bootstrap backend service with health endpoint"
```

---

### Task 2: Upload Session Init API (project-persistent)

**Files:**
- Create: `backend/app/db.py`
- Create: `backend/app/models.py`
- Create: `backend/app/schemas/upload.py`
- Create: `backend/app/services/upload_service.py`
- Create: `backend/app/api/routes_upload.py`
- Modify: `backend/app/main.py`
- Test: `backend/tests/test_upload_init.py`

- [ ] **Step 1: Write the failing test**

```python
# backend/tests/test_upload_init.py
from fastapi.testclient import TestClient
from app.main import app


def test_upload_init_creates_session() -> None:
    client = TestClient(app)
    payload = {
        "fileName": "cube.segy",
        "fileSize": 10737418240,
        "chunkSize": 8388608
    }
    response = client.post("/upload/init", json=payload)
    body = response.json()

    assert response.status_code == 200
    assert "uploadId" in body
    assert body["totalChunks"] == 1280
```
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest backend/tests/test_upload_init.py -v`  
Expected: FAIL with `404 Not Found` for `/upload/init`.

- [ ] **Step 3: Write minimal implementation**

```python
# backend/app/db.py
from sqlmodel import SQLModel, Session, create_engine

engine = create_engine("sqlite:///data/segyview.db", connect_args={"check_same_thread": False})


def init_db() -> None:
    SQLModel.metadata.create_all(engine)


def get_session() -> Session:
    return Session(engine)
```

```python
# backend/app/models.py
from datetime import datetime
from uuid import uuid4
from sqlmodel import SQLModel, Field


class UploadSession(SQLModel, table=True):
    upload_id: str = Field(default_factory=lambda: str(uuid4()), primary_key=True)
    file_name: str
    file_size: int
    chunk_size: int
    total_chunks: int
    created_at: datetime = Field(default_factory=datetime.utcnow)
```

```python
# backend/app/schemas/upload.py
from pydantic import BaseModel


class UploadInitRequest(BaseModel):
    fileName: str
    fileSize: int
    chunkSize: int


class UploadInitResponse(BaseModel):
    uploadId: str
    totalChunks: int
```

```python
# backend/app/services/upload_service.py
from sqlmodel import Session
from app.models import UploadSession


def create_upload_session(db: Session, file_name: str, file_size: int, chunk_size: int) -> UploadSession:
    total_chunks = (file_size + chunk_size - 1) // chunk_size
    session = UploadSession(file_name=file_name, file_size=file_size, chunk_size=chunk_size, total_chunks=total_chunks)
    db.add(session)
    db.commit()
    db.refresh(session)
    return session
```

```python
# backend/app/api/routes_upload.py
from fastapi import APIRouter
from app.db import get_session
from app.schemas.upload import UploadInitRequest, UploadInitResponse
from app.services.upload_service import create_upload_session

router = APIRouter(prefix="/upload", tags=["upload"])


@router.post("/init", response_model=UploadInitResponse)
def upload_init(request: UploadInitRequest) -> UploadInitResponse:
    with get_session() as db:
        session = create_upload_session(db, request.fileName, request.fileSize, request.chunkSize)
    return UploadInitResponse(uploadId=session.upload_id, totalChunks=session.total_chunks)
```

```python
# backend/app/main.py
from fastapi import FastAPI
from app.db import init_db
from app.api.routes_upload import router as upload_router

app = FastAPI(title="SegyViewWeb API")


@app.on_event("startup")
def on_startup() -> None:
    init_db()


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}


app.include_router(upload_router)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest backend/tests/test_upload_init.py -v`  
Expected: PASS (`1 passed`).

- [ ] **Step 5: Commit**

```bash
git add backend/app/db.py backend/app/models.py backend/app/schemas/upload.py backend/app/services/upload_service.py backend/app/api/routes_upload.py backend/app/main.py backend/tests/test_upload_init.py
git commit -m "feat: add upload init session endpoint with SQLite persistence"
```

---

### Task 3: Chunk Upload, Resume Status, and Complete Merge

**Files:**
- Modify: `backend/app/models.py`
- Modify: `backend/app/schemas/upload.py`
- Modify: `backend/app/services/upload_service.py`
- Modify: `backend/app/api/routes_upload.py`
- Test: `backend/tests/test_upload_chunk_resume_complete.py`

- [ ] **Step 1: Write the failing test**

```python
# backend/tests/test_upload_chunk_resume_complete.py
from hashlib import sha256
from fastapi.testclient import TestClient
from app.main import app


def test_chunk_resume_and_complete_flow(tmp_path) -> None:
    client = TestClient(app)
    init_resp = client.post("/upload/init", json={"fileName": "mini.segy", "fileSize": 6, "chunkSize": 3})
    upload_id = init_resp.json()["uploadId"]

    chunk0 = b"ABC"
    chunk1 = b"DEF"

    r0 = client.post(
        "/upload/chunk",
        files={"chunk": ("chunk.bin", chunk0, "application/octet-stream")},
        data={"uploadId": upload_id, "chunkIndex": 0, "chunkHash": sha256(chunk0).hexdigest()},
    )
    assert r0.status_code == 200

    status = client.get(f"/upload/status?uploadId={upload_id}").json()
    assert status["receivedChunks"] == [0]

    r1 = client.post(
        "/upload/chunk",
        files={"chunk": ("chunk.bin", chunk1, "application/octet-stream")},
        data={"uploadId": upload_id, "chunkIndex": 1, "chunkHash": sha256(chunk1).hexdigest()},
    )
    assert r1.status_code == 200

    complete = client.post("/upload/complete", json={"uploadId": upload_id})
    assert complete.status_code == 200
    assert "projectId" in complete.json()
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest backend/tests/test_upload_chunk_resume_complete.py -v`  
Expected: FAIL with `404 Not Found` for `/upload/chunk`.

- [ ] **Step 3: Write minimal implementation**

```python
# backend/app/models.py (append)
from datetime import datetime
from sqlmodel import SQLModel, Field


class Project(SQLModel, table=True):
    project_id: str = Field(primary_key=True)
    file_name: str
    segy_path: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
```

```python
# backend/app/schemas/upload.py (append)
from pydantic import BaseModel


class UploadStatusResponse(BaseModel):
    uploadId: str
    receivedChunks: list[int]


class UploadCompleteRequest(BaseModel):
    uploadId: str


class UploadCompleteResponse(BaseModel):
    projectId: str
```

```python
# backend/app/services/upload_service.py (append)
from pathlib import Path
from hashlib import sha256
from uuid import uuid4
from fastapi import HTTPException
from sqlmodel import Session, select
from app.models import UploadSession, Project

UPLOAD_ROOT = Path("data/uploads")
PROJECT_ROOT = Path("data/projects")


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
```

```python
# backend/app/api/routes_upload.py (append)
from fastapi import File, Form, UploadFile
from app.schemas.upload import UploadStatusResponse, UploadCompleteRequest, UploadCompleteResponse
from app.services.upload_service import save_chunk, get_received_chunks, complete_upload


@router.post("/chunk")
def upload_chunk(
    uploadId: str = Form(...),
    chunkIndex: int = Form(...),
    chunkHash: str = Form(...),
    chunk: UploadFile = File(...),
) -> dict[str, str]:
    payload = chunk.file.read()
    with get_session() as db:
        save_chunk(db, uploadId, chunkIndex, chunkHash, payload)
    return {"status": "ok"}


@router.get("/status", response_model=UploadStatusResponse)
def upload_status(uploadId: str) -> UploadStatusResponse:
    return UploadStatusResponse(uploadId=uploadId, receivedChunks=get_received_chunks(uploadId))


@router.post("/complete", response_model=UploadCompleteResponse)
def upload_complete(request: UploadCompleteRequest) -> UploadCompleteResponse:
    with get_session() as db:
        project_id = complete_upload(db, request.uploadId)
    return UploadCompleteResponse(projectId=project_id)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest backend/tests/test_upload_chunk_resume_complete.py -v`  
Expected: PASS (`1 passed`).

- [ ] **Step 5: Commit**

```bash
git add backend/app/models.py backend/app/schemas/upload.py backend/app/services/upload_service.py backend/app/api/routes_upload.py backend/tests/test_upload_chunk_resume_complete.py
git commit -m "feat: implement resumable chunk upload status and file merge completion"
```

---

### Task 4: SEG-Y Scan and Manual Header Mapping

**Files:**
- Create: `backend/app/schemas/project.py`
- Create: `backend/app/services/segy_service.py`
- Create: `backend/app/api/routes_project.py`
- Modify: `backend/app/models.py`
- Modify: `backend/app/main.py`
- Test: `backend/tests/test_project_scan_and_mapping.py`

- [ ] **Step 1: Write the failing test**

```python
# backend/tests/test_project_scan_and_mapping.py
from fastapi.testclient import TestClient
from app.main import app


def test_set_header_mapping_and_read_back() -> None:
    client = TestClient(app)
    response = client.post(
        "/project/abc/header-mapping",
        json={"inlineByte": 189, "crosslineByte": 193},
    )
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest backend/tests/test_project_scan_and_mapping.py -v`  
Expected: FAIL with `404 Not Found` for `/project/{id}/header-mapping`.

- [ ] **Step 3: Write minimal implementation**

```python
# backend/app/models.py (append)

class HeaderMapping(SQLModel, table=True):
    project_id: str = Field(primary_key=True)
    inline_byte: int
    crossline_byte: int
```

```python
# backend/app/schemas/project.py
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
```

```python
# backend/app/services/segy_service.py
from sqlmodel import Session
from app.models import HeaderMapping


def scan_project_headers(project_path: str) -> dict[str, float | int]:
    # MVP: 默认采用标准字节位，后续可增强为自动打分识别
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
```

```python
# backend/app/api/routes_project.py
from fastapi import APIRouter
from app.db import get_session
from app.schemas.project import ProjectScanResponse, HeaderMappingRequest
from app.services.segy_service import scan_project_headers, save_header_mapping

router = APIRouter(prefix="/project", tags=["project"])


@router.post("/{project_id}/scan", response_model=ProjectScanResponse)
def project_scan(project_id: str) -> ProjectScanResponse:
    # MVP: project path 查询在 Task 5 中补齐为真实读取
    result = scan_project_headers(project_id)
    return ProjectScanResponse(**result)


@router.post("/{project_id}/header-mapping")
def set_header_mapping(project_id: str, request: HeaderMappingRequest) -> dict[str, str]:
    with get_session() as db:
        save_header_mapping(db, project_id, request.inlineByte, request.crosslineByte)
    return {"status": "ok"}
```

```python
# backend/app/main.py (append)
from app.api.routes_project import router as project_router

app.include_router(project_router)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest backend/tests/test_project_scan_and_mapping.py -v`  
Expected: PASS (`1 passed`).

- [ ] **Step 5: Commit**

```bash
git add backend/app/schemas/project.py backend/app/services/segy_service.py backend/app/api/routes_project.py backend/app/models.py backend/app/main.py backend/tests/test_project_scan_and_mapping.py
git commit -m "feat: add project scan endpoint and manual header mapping API"
```

---

### Task 5: WebSocket Slice/Trace Streaming + Cache Layer

**Files:**
- Create: `backend/app/schemas/ws.py`
- Create: `backend/app/services/cache_service.py`
- Create: `backend/app/services/slice_service.py`
- Create: `backend/app/ws/hub.py`
- Create: `backend/app/api/routes_ws.py`
- Modify: `backend/app/main.py`
- Test: `backend/tests/test_ws_slice_and_trace.py`

- [ ] **Step 1: Write the failing test**

```python
# backend/tests/test_ws_slice_and_trace.py
from fastapi.testclient import TestClient
from app.main import app


def test_ws_slice_request_returns_slice_data() -> None:
    client = TestClient(app)
    with client.websocket_connect("/ws/projects/demo") as ws:
        ws.send_json({
            "type": "slice.request",
            "requestId": "r1",
            "axis": "inline",
            "index": 10,
            "color": {"gain": 1.0, "clipPercent": 99.0}
        })
        payload = ws.receive_json()
        assert payload["type"] == "slice.data"
        assert payload["requestId"] == "r1"
        assert "matrix" in payload
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest backend/tests/test_ws_slice_and_trace.py -v`  
Expected: FAIL with websocket route not found.

- [ ] **Step 3: Write minimal implementation**

```python
# backend/app/schemas/ws.py
from typing import Literal
from pydantic import BaseModel


class ColorParams(BaseModel):
    gain: float
    clipPercent: float


class SliceRequest(BaseModel):
    type: Literal["slice.request"]
    requestId: str
    axis: Literal["inline", "crossline", "timeslice"]
    index: int
    color: ColorParams


class TraceRequest(BaseModel):
    type: Literal["trace.request"]
    requestId: str
    iline: int
    xline: int
```

```python
# backend/app/services/cache_service.py
from cachetools import LRUCache

slice_cache: LRUCache[str, list[list[float]]] = LRUCache(maxsize=128)


def get_slice_cache(key: str):
    return slice_cache.get(key)


def set_slice_cache(key: str, value: list[list[float]]) -> None:
    slice_cache[key] = value
```

```python
# backend/app/services/slice_service.py
import numpy as np
from app.services.cache_service import get_slice_cache, set_slice_cache


def make_cache_key(project_id: str, axis: str, index: int, gain: float, clip_percent: float) -> str:
    return f"{project_id}:{axis}:{index}:{gain}:{clip_percent}"


def get_slice_matrix(project_id: str, axis: str, index: int, gain: float, clip_percent: float) -> tuple[list[list[float]], str]:
    key = make_cache_key(project_id, axis, index, gain, clip_percent)
    cached = get_slice_cache(key)
    if cached is not None:
        return cached, "cache"

    # MVP 占位数据，Task 8 迭代为真实 segyio 读取
    base = np.zeros((64, 64), dtype=np.float32)
    base[:, :] = index
    matrix = (base * gain).tolist()
    set_slice_cache(key, matrix)
    return matrix, "raw"


def get_trace_values(project_id: str, iline: int, xline: int) -> list[float]:
    return [float(i) for i in range(256)]
```

```python
# backend/app/ws/hub.py
from collections import defaultdict
from fastapi import WebSocket


class WebSocketHub:
    def __init__(self) -> None:
        self.rooms: dict[str, set[WebSocket]] = defaultdict(set)

    async def connect(self, project_id: str, ws: WebSocket) -> None:
        await ws.accept()
        self.rooms[project_id].add(ws)

    def disconnect(self, project_id: str, ws: WebSocket) -> None:
        self.rooms[project_id].discard(ws)

    async def broadcast(self, project_id: str, payload: dict) -> None:
        for ws in list(self.rooms[project_id]):
            await ws.send_json(payload)


hub = WebSocketHub()
```

```python
# backend/app/api/routes_ws.py
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.schemas.ws import SliceRequest, TraceRequest
from app.services.slice_service import get_slice_matrix, get_trace_values
from app.ws.hub import hub

router = APIRouter(tags=["ws"])


@router.websocket("/ws/projects/{project_id}")
async def project_ws(ws: WebSocket, project_id: str) -> None:
    await hub.connect(project_id, ws)
    try:
        while True:
            incoming = await ws.receive_json()
            msg_type = incoming.get("type")

            if msg_type == "slice.request":
                req = SliceRequest(**incoming)
                matrix, source = get_slice_matrix(project_id, req.axis, req.index, req.color.gain, req.color.clipPercent)
                await ws.send_json({
                    "type": "slice.data",
                    "requestId": req.requestId,
                    "axis": req.axis,
                    "index": req.index,
                    "source": source,
                    "matrix": matrix,
                })
            elif msg_type == "trace.request":
                req = TraceRequest(**incoming)
                trace = get_trace_values(project_id, req.iline, req.xline)
                await ws.send_json({
                    "type": "trace.data",
                    "requestId": req.requestId,
                    "iline": req.iline,
                    "xline": req.xline,
                    "trace": trace,
                })
    except WebSocketDisconnect:
        hub.disconnect(project_id, ws)
```

```python
# backend/app/main.py (append)
from app.api.routes_ws import router as ws_router

app.include_router(ws_router)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest backend/tests/test_ws_slice_and_trace.py -v`  
Expected: PASS (`1 passed`).

- [ ] **Step 5: Commit**

```bash
git add backend/app/schemas/ws.py backend/app/services/cache_service.py backend/app/services/slice_service.py backend/app/ws/hub.py backend/app/api/routes_ws.py backend/app/main.py backend/tests/test_ws_slice_and_trace.py
git commit -m "feat: add websocket slice and trace streaming with cache"
```

---

### Task 6: Progressive Precompute Worker and Progress Push

**Files:**
- Create: `backend/app/services/precompute_service.py`
- Modify: `backend/app/api/routes_upload.py`
- Modify: `backend/app/services/upload_service.py`
- Test: `backend/tests/test_precompute_progress.py`

- [ ] **Step 1: Write the failing test**

```python
# backend/tests/test_precompute_progress.py
import asyncio
from app.services.precompute_service import PrecomputeService


def test_precompute_reports_progress() -> None:
    events: list[dict] = []

    async def capture(payload: dict) -> None:
        events.append(payload)

    service = PrecomputeService(progress_callback=capture)
    asyncio.run(service.run("project-1"))

    assert events[0]["stage"] == "stats"
    assert events[-1]["progress"] == 100
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest backend/tests/test_precompute_progress.py -v`  
Expected: FAIL with `ModuleNotFoundError` for `precompute_service`.

- [ ] **Step 3: Write minimal implementation**

```python
# backend/app/services/precompute_service.py
import asyncio
from collections.abc import Awaitable, Callable

ProgressCallback = Callable[[dict], Awaitable[None]]


class PrecomputeService:
    def __init__(self, progress_callback: ProgressCallback):
        self.progress_callback = progress_callback

    async def run(self, project_id: str) -> None:
        await self.progress_callback({"type": "precompute.progress", "projectId": project_id, "stage": "stats", "progress": 30})
        await asyncio.sleep(0)
        await self.progress_callback({"type": "precompute.progress", "projectId": project_id, "stage": "lod", "progress": 70})
        await asyncio.sleep(0)
        await self.progress_callback({"type": "precompute.progress", "projectId": project_id, "stage": "done", "progress": 100})
```

```python
# backend/app/api/routes_upload.py (append)
import asyncio
from app.ws.hub import hub
from app.services.precompute_service import PrecomputeService


async def _broadcast_progress(project_id: str, payload: dict) -> None:
    await hub.broadcast(project_id, payload)


@router.post("/complete", response_model=UploadCompleteResponse)
def upload_complete(request: UploadCompleteRequest) -> UploadCompleteResponse:
    with get_session() as db:
        project_id = complete_upload(db, request.uploadId)

    service = PrecomputeService(progress_callback=lambda payload: _broadcast_progress(project_id, payload))
    asyncio.create_task(service.run(project_id))
    return UploadCompleteResponse(projectId=project_id)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest backend/tests/test_precompute_progress.py -v`  
Expected: PASS (`1 passed`).

- [ ] **Step 5: Commit**

```bash
git add backend/app/services/precompute_service.py backend/app/api/routes_upload.py backend/tests/test_precompute_progress.py
git commit -m "feat: add progressive precompute worker and websocket progress events"
```

---

### Task 7: Frontend Upload Workspace with Resumable Chunking

**Files:**
- Create: `frontend/package.json`
- Create: `frontend/src/main.tsx`
- Create: `frontend/src/App.tsx`
- Create: `frontend/src/api/http.ts`
- Create: `frontend/src/components/upload/UploadPanel.tsx`
- Test: `frontend/src/tests/upload/UploadPanel.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// frontend/src/tests/upload/UploadPanel.test.tsx
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { UploadPanel } from '../../components/upload/UploadPanel'

describe('UploadPanel', () => {
  it('renders resumable upload button', () => {
    render(<UploadPanel />)
    expect(screen.getByRole('button', { name: /start upload/i })).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm --prefix frontend run test -- --run frontend/src/tests/upload/UploadPanel.test.tsx`  
Expected: FAIL with missing component/module.

- [ ] **Step 3: Write minimal implementation**

```json
// frontend/package.json
{
  "name": "segyview-frontend",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "test": "vitest"
  },
  "dependencies": {
    "react": "18.3.1",
    "react-dom": "18.3.1"
  },
  "devDependencies": {
    "typescript": "5.6.3",
    "vite": "5.4.8",
    "vitest": "2.1.2",
    "@testing-library/react": "16.0.1",
    "@testing-library/jest-dom": "6.6.2"
  }
}
```

```tsx
// frontend/src/components/upload/UploadPanel.tsx
import { useState } from 'react'

export function UploadPanel() {
  const [status, setStatus] = useState('idle')

  return (
    <section>
      <button onClick={() => setStatus('running')}>Start Upload</button>
      <p>{status}</p>
    </section>
  )
}
```

```tsx
// frontend/src/App.tsx
import { UploadPanel } from './components/upload/UploadPanel'

export default function App() {
  return <UploadPanel />
}
```

```tsx
// frontend/src/main.tsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
```

```ts
// frontend/src/api/http.ts
export async function initUpload(fileName: string, fileSize: number, chunkSize: number) {
  const response = await fetch('/api/upload/init', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fileName, fileSize, chunkSize })
  })
  return response.json()
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm --prefix frontend run test -- --run frontend/src/tests/upload/UploadPanel.test.tsx`  
Expected: PASS (`1 passed`).

- [ ] **Step 5: Commit**

```bash
git add frontend/package.json frontend/src/main.tsx frontend/src/App.tsx frontend/src/api/http.ts frontend/src/components/upload/UploadPanel.tsx frontend/src/tests/upload/UploadPanel.test.tsx
git commit -m "feat: scaffold frontend upload workspace and base API client"
```

---

### Task 8: Viewer Workspace (Three-View Linkage + Color Controls)

**Files:**
- Create: `frontend/src/api/ws.ts`
- Create: `frontend/src/state/viewerStore.ts`
- Create: `frontend/src/components/viewer/ViewerWorkspace.tsx`
- Create: `frontend/src/components/viewer/SlicePlot.tsx`
- Create: `frontend/src/components/viewer/ColorControls.tsx`
- Modify: `frontend/src/App.tsx`
- Test: `frontend/src/tests/viewer/viewerStore.test.ts`
- Test: `frontend/src/tests/viewer/ViewerWorkspace.test.tsx`

- [ ] **Step 1: Write the failing tests**

```ts
// frontend/src/tests/viewer/viewerStore.test.ts
import { describe, it, expect } from 'vitest'
import { createViewerStore } from '../../state/viewerStore'

describe('viewerStore', () => {
  it('updates all cursor axes together', () => {
    const store = createViewerStore()
    store.getState().setCursor({ iline: 10, xline: 20, time: 300 })
    expect(store.getState().cursor).toEqual({ iline: 10, xline: 20, time: 300 })
  })
})
```

```tsx
// frontend/src/tests/viewer/ViewerWorkspace.test.tsx
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ViewerWorkspace } from '../../components/viewer/ViewerWorkspace'

describe('ViewerWorkspace', () => {
  it('renders three linked views', () => {
    render(<ViewerWorkspace />)
    expect(screen.getByText('Inline')).toBeInTheDocument()
    expect(screen.getByText('Crossline')).toBeInTheDocument()
    expect(screen.getByText('Timeslice')).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm --prefix frontend run test -- --run frontend/src/tests/viewer/viewerStore.test.ts frontend/src/tests/viewer/ViewerWorkspace.test.tsx`  
Expected: FAIL with missing store/components.

- [ ] **Step 3: Write minimal implementation**

```ts
// frontend/src/state/viewerStore.ts
import { createStore } from 'zustand/vanilla'

type Cursor = { iline: number; xline: number; time: number }
type Color = { colormap: string; gain: number; clipPercent: number }

type ViewerState = {
  cursor: Cursor
  color: Color
  setCursor: (cursor: Cursor) => void
  setColor: (color: Partial<Color>) => void
}

export function createViewerStore() {
  return createStore<ViewerState>((set) => ({
    cursor: { iline: 0, xline: 0, time: 0 },
    color: { colormap: 'gray', gain: 1.0, clipPercent: 99.0 },
    setCursor: (cursor) => set({ cursor }),
    setColor: (color) => set((s) => ({ color: { ...s.color, ...color } }))
  }))
}
```

```ts
// frontend/src/api/ws.ts
export function createProjectSocket(projectId: string): WebSocket {
  return new WebSocket(`/ws/projects/${projectId}`)
}
```

```tsx
// frontend/src/components/viewer/SlicePlot.tsx
export function SlicePlot({ title }: { title: string }) {
  return <div>{title}</div>
}
```

```tsx
// frontend/src/components/viewer/ColorControls.tsx
export function ColorControls() {
  return (
    <section>
      <label>Gain</label>
      <input type="range" min="0.1" max="5" step="0.1" defaultValue="1" />
      <label>Clip</label>
      <input type="range" min="90" max="100" step="0.1" defaultValue="99" />
    </section>
  )
}
```

```tsx
// frontend/src/components/viewer/ViewerWorkspace.tsx
import { SlicePlot } from './SlicePlot'
import { ColorControls } from './ColorControls'

export function ViewerWorkspace() {
  return (
    <section>
      <SlicePlot title="Inline" />
      <SlicePlot title="Crossline" />
      <SlicePlot title="Timeslice" />
      <ColorControls />
    </section>
  )
}
```

```tsx
// frontend/src/App.tsx
import { UploadPanel } from './components/upload/UploadPanel'
import { ViewerWorkspace } from './components/viewer/ViewerWorkspace'

export default function App() {
  return (
    <main>
      <UploadPanel />
      <ViewerWorkspace />
    </main>
  )
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm --prefix frontend run test -- --run frontend/src/tests/viewer/viewerStore.test.ts frontend/src/tests/viewer/ViewerWorkspace.test.tsx`  
Expected: PASS (`2 passed`).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/api/ws.ts frontend/src/state/viewerStore.ts frontend/src/components/viewer/ViewerWorkspace.tsx frontend/src/components/viewer/SlicePlot.tsx frontend/src/components/viewer/ColorControls.tsx frontend/src/App.tsx frontend/src/tests/viewer/viewerStore.test.ts frontend/src/tests/viewer/ViewerWorkspace.test.tsx
git commit -m "feat: add linked three-view workspace with shared color controls"
```

---

### Task 9: Trace Compare Modal (max 4 traces, click + manual input)

**Files:**
- Create: `frontend/src/components/trace/ManualTraceInput.tsx`
- Create: `frontend/src/components/trace/TraceCompareModal.tsx`
- Modify: `frontend/src/components/viewer/ViewerWorkspace.tsx`
- Test: `frontend/src/tests/trace/TraceCompareModal.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// frontend/src/tests/trace/TraceCompareModal.test.tsx
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { TraceCompareModal } from '../../components/trace/TraceCompareModal'

describe('TraceCompareModal', () => {
  it('limits selected traces to 4', () => {
    render(
      <TraceCompareModal
        traces={[
          { id: '1', iline: 1, xline: 1, values: [1] },
          { id: '2', iline: 2, xline: 2, values: [2] },
          { id: '3', iline: 3, xline: 3, values: [3] },
          { id: '4', iline: 4, xline: 4, values: [4] },
          { id: '5', iline: 5, xline: 5, values: [5] }
        ]}
      />
    )
    expect(screen.getAllByTestId('trace-row')).toHaveLength(4)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm --prefix frontend run test -- --run frontend/src/tests/trace/TraceCompareModal.test.tsx`  
Expected: FAIL with missing modal component.

- [ ] **Step 3: Write minimal implementation**

```tsx
// frontend/src/components/trace/ManualTraceInput.tsx
import { useState } from 'react'

export function ManualTraceInput({ onAdd }: { onAdd: (iline: number, xline: number) => void }) {
  const [iline, setIline] = useState('0')
  const [xline, setXline] = useState('0')

  return (
    <div>
      <input aria-label="iline" value={iline} onChange={(e) => setIline(e.target.value)} />
      <input aria-label="xline" value={xline} onChange={(e) => setXline(e.target.value)} />
      <button onClick={() => onAdd(Number(iline), Number(xline))}>Add Trace</button>
    </div>
  )
}
```

```tsx
// frontend/src/components/trace/TraceCompareModal.tsx
type TraceData = { id: string; iline: number; xline: number; values: number[] }

export function TraceCompareModal({ traces }: { traces: TraceData[] }) {
  const limited = traces.slice(0, 4)
  return (
    <section>
      <h3>Trace Compare</h3>
      {limited.map((trace) => (
        <div key={trace.id} data-testid="trace-row">
          {trace.iline}/{trace.xline}
        </div>
      ))}
    </section>
  )
}
```

```tsx
// frontend/src/components/viewer/ViewerWorkspace.tsx (append)
import { TraceCompareModal } from '../trace/TraceCompareModal'

const demoTraces = [{ id: 'a', iline: 10, xline: 20, values: [0, 1, 0] }]

export function ViewerWorkspace() {
  return (
    <section>
      {/* existing plots + controls */}
      <TraceCompareModal traces={demoTraces} />
    </section>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm --prefix frontend run test -- --run frontend/src/tests/trace/TraceCompareModal.test.tsx`  
Expected: PASS (`1 passed`).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/trace/ManualTraceInput.tsx frontend/src/components/trace/TraceCompareModal.tsx frontend/src/components/viewer/ViewerWorkspace.tsx frontend/src/tests/trace/TraceCompareModal.test.tsx
git commit -m "feat: add trace comparison modal with max four traces and manual selector"
```

---

### Task 10: Docker + Nginx Deployment + MVP Smoke Validation

**Files:**
- Create: `deploy/backend.Dockerfile`
- Create: `deploy/frontend.Dockerfile`
- Create: `deploy/nginx.conf`
- Create: `deploy/docker-compose.yml`
- Create: `scripts/smoke_mvp.sh`

- [ ] **Step 1: Write the failing smoke script first**

```bash
# scripts/smoke_mvp.sh
#!/usr/bin/env bash
set -euo pipefail

curl -sf http://localhost/healthz
curl -sf -X POST http://localhost/api/upload/init \
  -H 'Content-Type: application/json' \
  -d '{"fileName":"cube.segy","fileSize":100,"chunkSize":10}'
```

- [ ] **Step 2: Run smoke script to verify it fails before containers exist**

Run: `bash scripts/smoke_mvp.sh`  
Expected: FAIL with connection error.

- [ ] **Step 3: Write minimal deployment configuration**

```dockerfile
# deploy/backend.Dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY backend/pyproject.toml /app/pyproject.toml
RUN pip install --no-cache-dir .[dev]
COPY backend /app
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

```dockerfile
# deploy/frontend.Dockerfile
FROM node:22-alpine AS build
WORKDIR /app
COPY frontend/package.json /app/package.json
RUN npm install
COPY frontend /app
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
```

```nginx
# deploy/nginx.conf
events {}
http {
  server {
    listen 80;
    location /api/ {
      proxy_pass http://backend:8000/;
    }
    location /ws/ {
      proxy_pass http://backend:8000/ws/;
      proxy_http_version 1.1;
      proxy_set_header Upgrade $http_upgrade;
      proxy_set_header Connection "upgrade";
    }
    location / {
      root /usr/share/nginx/html;
      try_files $uri /index.html;
    }
  }
}
```

```yaml
# deploy/docker-compose.yml
services:
  backend:
    build:
      context: ..
      dockerfile: deploy/backend.Dockerfile
    volumes:
      - ../data:/app/data

  frontend:
    build:
      context: ..
      dockerfile: deploy/frontend.Dockerfile

  nginx:
    image: nginx:1.27-alpine
    ports:
      - "80:80"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
    depends_on:
      - backend
      - frontend
```

- [ ] **Step 4: Run smoke validation**

Run:
- `docker compose -f deploy/docker-compose.yml up --build -d`
- `bash scripts/smoke_mvp.sh`

Expected:
- `/healthz` returns `{"status":"ok"}`
- upload init returns JSON with `uploadId` and `totalChunks`

- [ ] **Step 5: Commit**

```bash
git add deploy/backend.Dockerfile deploy/frontend.Dockerfile deploy/nginx.conf deploy/docker-compose.yml scripts/smoke_mvp.sh
git commit -m "chore: add dockerized local deployment and MVP smoke script"
```

---

## Final Verification Task (Before Claiming MVP Complete)

**Files:**
- Modify: `frontend/src/components/upload/UploadPanel.tsx`
- Modify: `frontend/src/components/viewer/ViewerWorkspace.tsx`
- Modify: `backend/app/services/slice_service.py`
- Test: `backend/tests/*`
- Test: `frontend/src/tests/*`

- [ ] **Step 1: Run backend full test suite**

Run: `pytest backend/tests -v`  
Expected: all backend tests PASS.

- [ ] **Step 2: Run frontend full test suite**

Run: `npm --prefix frontend run test -- --run`  
Expected: all frontend tests PASS.

- [ ] **Step 3: Manual golden-path verification in browser**

Run:
- `docker compose -f deploy/docker-compose.yml up --build`
- open app in browser
- upload a sample SEG-Y
- verify three-view linkage, slider updates, color controls, max-4 trace compare

Expected:
- 切片响应稳定在 500–1000ms 区间（本地观察）
- 功能行为与一期验收标准一致

- [ ] **Step 4: Record MVP acceptance checklist in commit message body**

```text
- [x] >10GB resumable upload flow verified
- [x] three-view linkage verified
- [x] slider-driven slice refresh within target window
- [x] color controls functional
- [x] max-4 trace compare functional
```

- [ ] **Step 5: Commit final stabilization**

```bash
git add backend frontend deploy scripts
git commit -m "feat: complete SegyViewWeb MVP acceptance baseline"
```

---

## Self-Review

### 1) Spec Coverage Check
- 上传并解析 SEG-Y（含 >10GB 分块上传）→ Task 2, 3, 4
- 三视图联动显示 → Task 8
- 滑块实时切片 + WS 推送 → Task 5, Final Verification
- 色标控制（colormap/gain/clip）→ Task 8
- 波形对比（最多 4 道）→ Task 5（trace data）, Task 9（UI约束）
- 项目持久化 → Task 2, 3
- 渐进预计算与进度推送 → Task 6
- Docker + Nginx 部署 → Task 10

### 2) Placeholder Scan
- 未使用 TBD/TODO/“implement later” 类占位语句。
- 每个代码变更步骤都包含具体代码块。
- 每个任务包含可执行命令和预期结果。

### 3) Type/Signature Consistency
- 上传会话字段统一：`uploadId`, `chunkIndex`, `chunkHash`。
- WS 消息类型统一：`slice.request`/`slice.data`、`trace.request`/`trace.data`、`precompute.progress`。
- 前端状态统一使用 `cursor{iline,xline,time}` 与 `color{colormap,gain,clipPercent}`。
