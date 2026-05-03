from fastapi.testclient import TestClient
from app.main import app


def test_upload_init_creates_session() -> None:
    client = TestClient(app)
    payload = {
        "fileName": "cube.segy",
        "fileSize": 10737418240,
        "chunkSize": 8388608,
    }
    response = client.post("/upload/init", json=payload)
    body = response.json()

    assert response.status_code == 200
    assert "uploadId" in body
    assert body["totalChunks"] == 1280
