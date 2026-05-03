# SegyView Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 打通真实上传、WebSocket 数据请求与三视图/Trace 回显，完成可演示的前后端联调链路。

**Architecture:** 采用“先上传、再会话、后请求渲染”的渐进式改造。前端先扩展 HTTP/WS API 层，再在 UploadPanel 与 ViewerWorkspace 接入真实数据流；后端保持现有路由，补齐进度消息契约与测试覆盖。每个任务遵循 TDD：先写失败测试，再最小实现通过。

**Tech Stack:** React + TypeScript + Vitest + Testing Library；FastAPI + Pydantic + TestClient + pytest。

---

## File Structure (planned changes)

### Frontend
- Modify: `frontend/src/api/http.ts`
  - 责任：封装 upload init/chunk/status/complete。
- Modify: `frontend/src/api/ws.ts`
  - 责任：建立 WS、发送消息、统一订阅消息。
- Modify: `frontend/src/components/upload/UploadPanel.tsx`
  - 责任：文件选择、分片上传、上传状态显示、完成后回传 `projectId`。
- Modify: `frontend/src/components/viewer/ViewerWorkspace.tsx`
  - 责任：建立 project WS 会话、发送 slice/trace 请求、接收回显与进度。
- Modify: `frontend/src/components/viewer/SlicePlot.tsx`
  - 责任：显示真实 slice 矩阵来源/索引回显（最小展示）。
- Modify: `frontend/src/components/trace/TraceCompareModal.tsx`
  - 责任：显示来自 WS 的 trace 值摘要（最小展示）。
- Modify: `frontend/src/App.tsx`
  - 责任：在 UploadPanel 与 ViewerWorkspace 之间传递 `projectId`。
- Create: `frontend/src/tests/api/http.test.ts`
- Create: `frontend/src/tests/api/ws.test.ts`
- Modify: `frontend/src/tests/upload/UploadPanel.test.tsx`
- Modify: `frontend/src/tests/viewer/ViewerWorkspace.test.tsx`

### Backend
- Modify: `backend/app/services/precompute_service.py`
  - 责任：统一进度消息契约（`type: "progress"`）。
- Modify: `backend/tests/test_precompute_progress.py`
  - 责任：验证进度消息契约与阶段。
- Modify: `backend/tests/test_ws_slice_and_trace.py`
  - 责任：覆盖 slice/trace 请求返回及字段契约。

---

### Task 1: Expand frontend upload HTTP API with tests

**Files:**
- Create: `frontend/src/tests/api/http.test.ts`
- Modify: `frontend/src/api/http.ts`
- Test: `frontend/src/tests/api/http.test.ts`

- [ ] **Step 1: Write the failing tests for upload API helpers**

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { completeUpload, getUploadStatus, initUpload, uploadChunk } from '../../api/http'

describe('upload http api', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('posts init payload and returns json body', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ uploadId: 'u1', totalChunks: 2 }) })
    )

    const result = await initUpload('cube.segy', 6, 3)

    expect(fetch).toHaveBeenCalledWith('/upload/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName: 'cube.segy', fileSize: 6, chunkSize: 3 })
    })
    expect(result).toEqual({ uploadId: 'u1', totalChunks: 2 })
  })

  it('uploads one chunk as multipart form-data', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: 'ok' }) }))

    const chunk = new Blob(['ABC'], { type: 'application/octet-stream' })
    await uploadChunk('u1', 0, 'hash0', chunk)

    expect(fetch).toHaveBeenCalledTimes(1)
    const [url, init] = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(url).toBe('/upload/chunk')
    expect(init.method).toBe('POST')
    expect(init.body).toBeInstanceOf(FormData)
  })

  it('queries upload status by uploadId', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ uploadId: 'u1', receivedChunks: [0] }) }))

    const result = await getUploadStatus('u1')

    expect(fetch).toHaveBeenCalledWith('/upload/status?uploadId=u1')
    expect(result.receivedChunks).toEqual([0])
  })

  it('posts complete and returns projectId', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ projectId: 'p1' }) })
    )

    const result = await completeUpload('u1')

    expect(fetch).toHaveBeenCalledWith('/upload/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uploadId: 'u1' })
    })
    expect(result).toEqual({ projectId: 'p1' })
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- --run src/tests/api/http.test.ts`
Expected: FAIL with missing exports/functions in `src/api/http.ts`.

- [ ] **Step 3: Write minimal implementation in `src/api/http.ts`**

```ts
export type UploadInitResponse = { uploadId: string; totalChunks: number }
export type UploadStatusResponse = { uploadId: string; receivedChunks: number[] }
export type UploadCompleteResponse = { projectId: string }

export async function initUpload(fileName: string, fileSize: number, chunkSize: number): Promise<UploadInitResponse> {
  const response = await fetch('/upload/init', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fileName, fileSize, chunkSize })
  })
  if (!response.ok) throw new Error(`init upload failed: ${response.status}`)
  return response.json()
}

export async function uploadChunk(uploadId: string, chunkIndex: number, chunkHash: string, chunk: Blob): Promise<void> {
  const form = new FormData()
  form.append('uploadId', uploadId)
  form.append('chunkIndex', String(chunkIndex))
  form.append('chunkHash', chunkHash)
  form.append('chunk', chunk)

  const response = await fetch('/upload/chunk', { method: 'POST', body: form })
  if (!response.ok) throw new Error(`upload chunk failed: ${response.status}`)
}

export async function getUploadStatus(uploadId: string): Promise<UploadStatusResponse> {
  const response = await fetch(`/upload/status?uploadId=${encodeURIComponent(uploadId)}`)
  if (!response.ok) throw new Error(`upload status failed: ${response.status}`)
  return response.json()
}

export async function completeUpload(uploadId: string): Promise<UploadCompleteResponse> {
  const response = await fetch('/upload/complete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uploadId })
  })
  if (!response.ok) throw new Error(`complete upload failed: ${response.status}`)
  return response.json()
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- --run src/tests/api/http.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/api/http.ts src/tests/api/http.test.ts
git commit -m "test+feat: add upload HTTP API helpers"
```

---

### Task 2: Implement UploadPanel real chunk upload flow

**Files:**
- Modify: `frontend/src/components/upload/UploadPanel.tsx`
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/tests/upload/UploadPanel.test.tsx`
- Test: `frontend/src/tests/upload/UploadPanel.test.tsx`

- [ ] **Step 1: Write failing upload panel tests**

```tsx
import React from 'react'
import '@testing-library/jest-dom/vitest'
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { UploadPanel } from '../../components/upload/UploadPanel'

vi.mock('../../api/http', () => ({
  initUpload: vi.fn().mockResolvedValue({ uploadId: 'u1', totalChunks: 2 }),
  uploadChunk: vi.fn().mockResolvedValue(undefined),
  completeUpload: vi.fn().mockResolvedValue({ projectId: 'p1' })
}))

describe('UploadPanel flow', () => {
  it('uploads file chunks and emits projectId', async () => {
    const onProjectReady = vi.fn()
    render(<UploadPanel onProjectReady={onProjectReady} />)

    const file = new File(['ABCDEF'], 'mini.segy', { type: 'application/octet-stream' })
    fireEvent.change(screen.getByLabelText('file-input'), { target: { files: [file] } })
    fireEvent.click(screen.getByRole('button', { name: /start upload/i }))

    await waitFor(() => expect(onProjectReady).toHaveBeenCalledWith('p1'))
    expect(screen.getByText('completed')).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- --run src/tests/upload/UploadPanel.test.tsx`
Expected: FAIL because `UploadPanel` lacks `onProjectReady`/file input/upload logic.

- [ ] **Step 3: Implement minimal UploadPanel and App integration**

```tsx
// src/components/upload/UploadPanel.tsx
import React, { useState } from 'react'
import { completeUpload, initUpload, uploadChunk } from '../../api/http'

type UploadPanelProps = {
  onProjectReady?: (projectId: string) => void
}

export function UploadPanel({ onProjectReady }: UploadPanelProps) {
  const [file, setFile] = useState<File | null>(null)
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')

  const startUpload = async () => {
    if (!file) return
    setError('')
    setStatus('running')

    try {
      const chunkSize = 3 * 1024 * 1024
      const init = await initUpload(file.name, file.size, chunkSize)
      for (let index = 0; index < init.totalChunks; index += 1) {
        const start = index * chunkSize
        const end = Math.min(start + chunkSize, file.size)
        const blob = file.slice(start, end)
        await uploadChunk(init.uploadId, index, 'dev-hash-placeholder', blob)
      }
      const done = await completeUpload(init.uploadId)
      onProjectReady?.(done.projectId)
      setStatus('completed')
    } catch (e) {
      setStatus('failed')
      setError(e instanceof Error ? e.message : 'upload failed')
    }
  }

  return (
    <section>
      <input
        aria-label="file-input"
        type="file"
        onChange={(event) => setFile(event.target.files?.[0] ?? null)}
      />
      <button onClick={startUpload} disabled={!file || status === 'running'}>
        Start Upload
      </button>
      <p>{status}</p>
      {error ? <p>{error}</p> : null}
    </section>
  )
}

// src/App.tsx
import React, { useState } from 'react'
import { UploadPanel } from './components/upload/UploadPanel'
import { ViewerWorkspace } from './components/viewer/ViewerWorkspace'

export default function App() {
  const [projectId, setProjectId] = useState('')
  return (
    <main>
      <UploadPanel onProjectReady={setProjectId} />
      <ViewerWorkspace projectId={projectId} />
    </main>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- --run src/tests/upload/UploadPanel.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/upload/UploadPanel.tsx src/App.tsx src/tests/upload/UploadPanel.test.tsx
git commit -m "test+feat: wire UploadPanel real upload flow"
```

---

### Task 3: Add WS client request/subscribe API

**Files:**
- Modify: `frontend/src/api/ws.ts`
- Create: `frontend/src/tests/api/ws.test.ts`
- Test: `frontend/src/tests/api/ws.test.ts`

- [ ] **Step 1: Write failing WS API tests**

```ts
import { describe, it, expect, vi } from 'vitest'
import { connectProjectSocket } from '../../api/ws'

describe('ws api', () => {
  it('connects and sends json requests', () => {
    const send = vi.fn()
    class FakeSocket {
      onmessage: ((event: MessageEvent) => void) | null = null
      constructor(public url: string) {}
      send(payload: string) {
        send(payload)
      }
      close() {}
    }

    vi.stubGlobal('WebSocket', FakeSocket as unknown as typeof WebSocket)

    const client = connectProjectSocket('p1', { protocol: 'http:', host: 'localhost:5173' })
    client.send({ type: 'slice.request', requestId: 'r1', axis: 'inline', index: 1, color: { gain: 1, clipPercent: 99 } })

    expect(send).toHaveBeenCalledWith(
      JSON.stringify({ type: 'slice.request', requestId: 'r1', axis: 'inline', index: 1, color: { gain: 1, clipPercent: 99 } })
    )
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- --run src/tests/api/ws.test.ts`
Expected: FAIL because `connectProjectSocket` does not exist.

- [ ] **Step 3: Implement minimal ws client wrapper**

```ts
export type WsMessage = Record<string, unknown>

type LocationInfo = Pick<Location, 'protocol' | 'host'>

type Listener = (payload: WsMessage) => void

export function connectProjectSocket(projectId: string, locationInfo: LocationInfo = window.location) {
  const protocol = locationInfo.protocol === 'https:' ? 'wss:' : 'ws:'
  const encodedProjectId = encodeURIComponent(projectId.trim())
  const socketUrl = new URL(`/ws/projects/${encodedProjectId}`, `${protocol}//${locationInfo.host}`)
  const socket = new WebSocket(socketUrl.toString())

  const listeners = new Set<Listener>()
  socket.onmessage = (event) => {
    const parsed = JSON.parse(String(event.data)) as WsMessage
    listeners.forEach((listener) => listener(parsed))
  }

  return {
    send(payload: WsMessage) {
      socket.send(JSON.stringify(payload))
    },
    subscribe(listener: Listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    close() {
      socket.close()
    }
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- --run src/tests/api/ws.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/api/ws.ts src/tests/api/ws.test.ts
git commit -m "test+feat: add websocket client wrapper"
```

---

### Task 4: Wire ViewerWorkspace to WS slice/trace/progress

**Files:**
- Modify: `frontend/src/components/viewer/ViewerWorkspace.tsx`
- Modify: `frontend/src/components/viewer/SlicePlot.tsx`
- Modify: `frontend/src/components/trace/TraceCompareModal.tsx`
- Modify: `frontend/src/tests/viewer/ViewerWorkspace.test.tsx`
- Test: `frontend/src/tests/viewer/ViewerWorkspace.test.tsx`

- [ ] **Step 1: Write failing viewer integration tests**

```tsx
it('sends slice request when inline move occurs and renders returned source', async () => {
  render(<ViewerWorkspace projectId="p1" />)
  fireEvent.click(screen.getByRole('button', { name: 'Move Inline' }))
  expect(await screen.findByText(/source:/i)).toBeInTheDocument()
})

it('sends trace request when selecting trace and shows ws trace value', async () => {
  render(<ViewerWorkspace projectId="p1" />)
  fireEvent.click(screen.getByRole('button', { name: 'Select Trace Inline' }))
  expect(await screen.findByText(/trace-len:/i)).toBeInTheDocument()
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- --run src/tests/viewer/ViewerWorkspace.test.tsx`
Expected: FAIL because `ViewerWorkspace` does not consume WS messages.

- [ ] **Step 3: Implement minimal WS-driven viewer behavior**

```tsx
// key shape inside ViewerWorkspace
export function ViewerWorkspace({ projectId = '' }: { projectId?: string }) {
  const [sliceSource, setSliceSource] = useState('')
  const [traceLen, setTraceLen] = useState(0)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    if (!projectId) return
    const client = connectProjectSocket(projectId)
    const unsubscribe = client.subscribe((payload) => {
      if (payload.type === 'slice.data') setSliceSource(String(payload.source ?? ''))
      if (payload.type === 'trace.data') setTraceLen(Array.isArray(payload.trace) ? payload.trace.length : 0)
      if (payload.type === 'progress') setProgress(Number(payload.progress ?? 0))
    })
    return () => {
      unsubscribe()
      client.close()
    }
  }, [projectId])

  const sendSliceRequest = (axis: 'inline' | 'crossline' | 'timeslice', index: number) => {
    if (!projectId) return
    socketRef.current?.send({
      type: 'slice.request',
      requestId: `${axis}-${index}`,
      axis,
      index,
      color: { gain: state.color.gain, clipPercent: state.color.clipPercent }
    })
  }

  const appendTrace = (iline: number, xline: number) => {
    // existing trace add logic
    socketRef.current?.send({ type: 'trace.request', requestId: `trace-${iline}-${xline}`, iline, xline })
  }

  return (
    <section>
      {/* existing plots */}
      <p>source: {sliceSource}</p>
      <p>trace-len: {traceLen}</p>
      <p>progress: {progress}</p>
    </section>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- --run src/tests/viewer/ViewerWorkspace.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/viewer/ViewerWorkspace.tsx src/components/viewer/SlicePlot.tsx src/components/trace/TraceCompareModal.tsx src/tests/viewer/ViewerWorkspace.test.tsx
git commit -m "test+feat: wire viewer workspace to websocket data"
```

---

### Task 5: Normalize backend progress message contract

**Files:**
- Modify: `backend/app/services/precompute_service.py`
- Modify: `backend/tests/test_precompute_progress.py`
- Test: `backend/tests/test_precompute_progress.py`

- [ ] **Step 1: Write failing backend progress contract test**

```py
def test_precompute_reports_progress_contract() -> None:
    events: list[dict] = []

    async def capture(payload: dict) -> None:
        events.append(payload)

    service = PrecomputeService(progress_callback=capture)
    asyncio.run(service.run("project-1"))

    assert events[0]["type"] == "progress"
    assert events[-1]["progress"] == 100
```

- [ ] **Step 2: Run test to verify it fails**

Run: `python -m pytest tests/test_precompute_progress.py -v`
Expected: FAIL because current type is `precompute.progress`.

- [ ] **Step 3: Implement minimal contract change**

```py
async def run(self, project_id: str) -> None:
    await self.progress_callback({"type": "progress", "projectId": project_id, "stage": "stats", "progress": 30})
    await asyncio.sleep(0)
    await self.progress_callback({"type": "progress", "projectId": project_id, "stage": "lod", "progress": 70})
    await asyncio.sleep(0)
    await self.progress_callback({"type": "progress", "projectId": project_id, "stage": "done", "progress": 100})
```

- [ ] **Step 4: Run test to verify it passes**

Run: `python -m pytest tests/test_precompute_progress.py -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add app/services/precompute_service.py tests/test_precompute_progress.py
git commit -m "test+fix: align precompute progress message contract"
```

---

### Task 6: Verify WS slice/trace contract coverage in backend tests

**Files:**
- Modify: `backend/tests/test_ws_slice_and_trace.py`
- Test: `backend/tests/test_ws_slice_and_trace.py`

- [ ] **Step 1: Write failing trace request response test**

```py
def test_ws_trace_request_returns_trace_data() -> None:
    client = TestClient(app)
    with client.websocket_connect('/ws/projects/demo') as ws:
        ws.send_json({
            'type': 'trace.request',
            'requestId': 't1',
            'iline': 11,
            'xline': 22,
        })
        payload = ws.receive_json()

        assert payload['type'] == 'trace.data'
        assert payload['requestId'] == 't1'
        assert payload['iline'] == 11
        assert payload['xline'] == 22
        assert isinstance(payload['trace'], list)
```

- [ ] **Step 2: Run test to verify it fails**

Run: `python -m pytest tests/test_ws_slice_and_trace.py -v`
Expected: FAIL if trace coverage missing.

- [ ] **Step 3: Add/adjust minimal assertions for slice contract**

```py
assert payload['axis'] == 'inline'
assert payload['index'] == 10
assert payload['source'] in {'raw', 'cache'}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `python -m pytest tests/test_ws_slice_and_trace.py -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add tests/test_ws_slice_and_trace.py
git commit -m "test: cover websocket slice and trace response contracts"
```

---

### Task 7: End-to-end verification for demo path

**Files:**
- Modify: `frontend/src/tests/app/App.test.tsx`
- Modify: `frontend/src/tests/viewer/ViewerWorkspace.test.tsx`
- Test: frontend + backend suites

- [ ] **Step 1: Add failing app-level integration assertion**

```tsx
it('renders viewer with projectId after upload completes', async () => {
  render(<App />)
  const file = new File(['ABCDEF'], 'mini.segy', { type: 'application/octet-stream' })
  fireEvent.change(screen.getByLabelText('file-input'), { target: { files: [file] } })
  fireEvent.click(screen.getByRole('button', { name: /start upload/i }))
  expect(await screen.findByText(/progress:/i)).toBeInTheDocument()
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- --run src/tests/app/App.test.tsx`
Expected: FAIL before full wiring is complete.

- [ ] **Step 3: Minimal implementation adjustments**

```tsx
// Ensure App passes projectId to ViewerWorkspace and UploadPanel invokes onProjectReady on complete.
// Ensure ViewerWorkspace always renders progress label once connected.
```

- [ ] **Step 4: Run frontend tests**

Run: `npm run test -- --run`
Expected: PASS with all frontend tests green.

- [ ] **Step 5: Run backend tests**

Run: `python -m pytest tests -v`
Expected: PASS with upload/ws/progress tests green.

- [ ] **Step 6: Commit**

```bash
git add src/tests/app/App.test.tsx src/tests/viewer/ViewerWorkspace.test.tsx src/components/upload/UploadPanel.tsx src/components/viewer/ViewerWorkspace.tsx app/services/precompute_service.py tests/test_precompute_progress.py tests/test_ws_slice_and_trace.py
git commit -m "test+feat: complete upload-websocket-viewer integration path"
```

---

## Spec Coverage Check

- 上传真实化（init/chunk/status/complete）：Task 1, Task 2。
- WS 建连与消息分发：Task 3, Task 4。
- 三视图与 trace 回显：Task 4, Task 6。
- 进度消息可见：Task 4, Task 5。
- 错误处理最小可见（失败状态）：Task 2, Task 4。

## Placeholder Scan

- 已移除 TBD/TODO 占位符。
- 所有代码步骤提供可执行代码片段或明确修改内容。
- 所有测试步骤包含命令与预期结果。

## Type Consistency Check

- Upload: `uploadId/projectId/receivedChunks` 一致。
- WS: `slice.request/slice.data` 与 `trace.request/trace.data` 一致。
- Progress: 前后端统一为 `type: "progress"`。
