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
