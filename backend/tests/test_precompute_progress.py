import asyncio

from app.services.precompute_service import PrecomputeService


def test_precompute_reports_progress() -> None:
    events: list[dict] = []

    async def capture(payload: dict) -> None:
        events.append(payload)

    service = PrecomputeService(progress_callback=capture)
    asyncio.run(service.run("project-1"))

    assert events[0]["type"] == "progress"
    assert events[0]["stage"] == "stats"
    assert events[-1]["progress"] == 100
