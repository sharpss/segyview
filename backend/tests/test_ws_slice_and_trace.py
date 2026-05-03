from fastapi.testclient import TestClient

from app.main import app


def test_ws_slice_request_returns_slice_data() -> None:
    client = TestClient(app)
    with client.websocket_connect("/ws/projects/demo") as ws:
        ws.send_json(
            {
                "type": "slice.request",
                "requestId": "r1",
                "axis": "inline",
                "index": 10,
                "color": {"gain": 1.0, "clipPercent": 99.0},
            }
        )
        payload = ws.receive_json()
        assert payload["type"] == "slice.data"
        assert payload["requestId"] == "r1"
        assert payload["axis"] == "inline"
        assert payload["index"] == 10
        assert payload["source"] in {"raw", "cache"}
        assert "matrix" in payload


def test_ws_trace_request_returns_trace_data() -> None:
    client = TestClient(app)
    with client.websocket_connect("/ws/projects/demo") as ws:
        ws.send_json(
            {
                "type": "trace.request",
                "requestId": "t1",
                "iline": 11,
                "xline": 22,
            }
        )
        payload = ws.receive_json()
        assert payload["type"] == "trace.data"
        assert payload["requestId"] == "t1"
        assert payload["iline"] == 11
        assert payload["xline"] == 22
        assert isinstance(payload["trace"], list)
