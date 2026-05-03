import asyncio
from collections.abc import Awaitable, Callable

ProgressCallback = Callable[[dict], Awaitable[None]]


class PrecomputeService:
    def __init__(self, progress_callback: ProgressCallback):
        self.progress_callback = progress_callback

    async def run(self, project_id: str) -> None:
        await self.progress_callback({"type": "progress", "projectId": project_id, "stage": "stats", "progress": 30})
        await asyncio.sleep(0)
        await self.progress_callback({"type": "progress", "projectId": project_id, "stage": "lod", "progress": 70})
        await asyncio.sleep(0)
        await self.progress_callback({"type": "progress", "projectId": project_id, "stage": "done", "progress": 100})
