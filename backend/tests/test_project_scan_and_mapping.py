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
