# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository layout
- `backend/`: FastAPI + SQLModel service for upload/session/project workflows and WS streaming.
- `frontend/`: React + TypeScript (Vite) UI for upload and viewer interactions.
- `docs/superpowers/`: product spec and MVP implementation plan (design intent; not always fully implemented).

## Common development commands

### Backend (run from `backend/`)
- Install deps: `python -m pip install -e ".[dev]"`
- Run API locally: `uvicorn app.main:app --reload --host 0.0.0.0 --port 8000`
- Run all tests: `python -m pytest tests -v`
- Run single test: `python -m pytest tests/test_upload_init.py -v`

### Frontend (run from `frontend/`)
- Install deps: `npm ci`
- Start dev server: `npm run dev`
- Build production bundle: `npm run build`
- Run all tests: `npm run test -- --run`
- Run single test: `npm run test -- --run src/tests/viewer/viewerStore.test.ts`

### Linting
- No dedicated lint script/config is currently defined in `frontend/package.json` or backend project config.

## High-level architecture

### Backend request flow
- App entrypoint in `backend/app/main.py` wires routers and initializes SQLite schema on startup.
- HTTP routers:
  - `routes_upload.py`: chunked upload lifecycle (`/upload/init`, `/upload/chunk`, `/upload/status`, `/upload/complete`).
  - `routes_project.py`: project scan + header mapping endpoints (`/project/{id}/scan`, `/project/{id}/header-mapping`).
  - `routes_ws.py`: `/ws/projects/{project_id}` for interactive slice/trace requests.
- Persistence mixes SQLModel + filesystem:
  - SQLite (`backend/app/models.py`) stores upload sessions, project rows, and header mappings.
  - chunk files and merged SEG-Y outputs are written under `backend/data/uploads` and `backend/data/projects`.
- `PrecomputeService` starts asynchronously after upload completion and broadcasts progress over the WS hub.

### Backend compute/caching model
- `slice_service.py` handles slice and trace retrieval and tags slice source as `cache` or `raw`.
- `cache_service.py` provides in-memory LRU caching (`cachetools`) keyed by project + slice/color parameters.
- Current MVP slice/trace generation is placeholder numeric data; treat this as scaffolding for future real SEG-Y read paths.

### Frontend state and interaction model
- `src/App.tsx` composes two top-level areas: `UploadPanel` and `ViewerWorkspace`.
- `ViewerWorkspace` creates an isolated Zustand vanilla store instance (`createViewerStore`) and subscribes with `useSyncExternalStore`.
- Viewer state has shared cursor (`iline/xline/time`) and color controls (`gain`, `clipPercent`, `colormap`) that drive all three slice panels together.
- Trace comparison UI (`TraceCompareModal` + `ManualTraceInput`) keeps at most 4 traces in view.

### Frontend/backend integration points
- REST helper in `frontend/src/api/http.ts` currently targets `/api/upload/init`.
- WS helper in `frontend/src/api/ws.ts` builds URL from browser protocol/host and connects to `/ws/projects/{id}`.
- If running frontend/backend separately in dev, ensure proxy/routing aligns with the `/api/*` expectation in the frontend HTTP client.

## Test strategy snapshot
- Backend tests (`backend/tests/`) validate upload init/resume/complete behavior, header mapping route behavior, WS slice messaging, and precompute progress callbacks.
- Frontend tests (`frontend/src/tests/`) validate viewer store state transitions and key UI constraints (three-view presence, trace-limit behavior).
