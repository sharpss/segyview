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
                await ws.send_json(
                    {
                        "type": "slice.data",
                        "requestId": req.requestId,
                        "axis": req.axis,
                        "index": req.index,
                        "source": source,
                        "matrix": matrix,
                    }
                )
            elif msg_type == "trace.request":
                req = TraceRequest(**incoming)
                trace = get_trace_values(project_id, req.iline, req.xline)
                await ws.send_json(
                    {
                        "type": "trace.data",
                        "requestId": req.requestId,
                        "iline": req.iline,
                        "xline": req.xline,
                        "trace": trace,
                    }
                )
    except WebSocketDisconnect:
        hub.disconnect(project_id, ws)
