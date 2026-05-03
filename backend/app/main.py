from fastapi import FastAPI

from app.api.routes_project import router as project_router
from app.api.routes_upload import router as upload_router
from app.api.routes_ws import router as ws_router
from app.db import init_db

app = FastAPI(title="SegyViewWeb API")


@app.on_event("startup")
def on_startup() -> None:
    init_db()


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}


app.include_router(upload_router)
app.include_router(project_router)
app.include_router(ws_router)
