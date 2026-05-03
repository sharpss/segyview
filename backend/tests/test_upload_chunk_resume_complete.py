from hashlib import sha256

from fastapi.testclient import TestClient

from app.main import app


def test_chunk_resume_and_complete_flow() -> None:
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
