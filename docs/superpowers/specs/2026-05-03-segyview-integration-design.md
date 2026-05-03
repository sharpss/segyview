# SegyView 前后端联调设计（方案 A：渐进式端到端）

- 日期：2026-05-03
- 范围：允许同时修改前端与后端，以达成“接近产品演示”的完整链路
- 目标：真实上传 + WS 实时请求 + 三视图/Trace 回显 + 可见进度

## 1. 架构与阶段

### 阶段 1：上传链路真实化
前端 `UploadPanel` 从本地文件读取并分片，调用：
1. `POST /upload/init` 获取 `uploadId` 与 `totalChunks`
2. 循环 `POST /upload/chunk` 上传每个分片
3. 必要时 `GET /upload/status` 对齐断点续传状态
4. `POST /upload/complete` 获取 `projectId`

上传成功后将 `projectId` 注入 viewer 会话状态。

### 阶段 2：WS 会话建立
前端通过 `/ws/projects/{projectId}` 建立 WebSocket。建立统一消息分发器，按 `type` 路由到 slice/trace/progress 处理器。

### 阶段 3：三视图请求真实化
- 视图状态变更时发 `slice.request`
- Trace 选择/手动输入时发 `trace.request`
- 收到 `slice.data`/`trace.data` 后更新对应 UI 状态

### 阶段 4：演示兜底
提供最小失败态（上传失败、连接中断、协议异常）并可恢复，确保演示链路不中断。

## 2. 数据契约

### HTTP
- `POST /upload/init`
  - 请求：`{ fileName, fileSize, chunkSize }`
  - 响应：`{ uploadId, totalChunks }`
- `POST /upload/chunk`（`multipart/form-data`）
  - 字段：`uploadId, chunkIndex, chunkHash, chunk`
  - 响应：`{ status: "ok" }`
- `GET /upload/status?uploadId=...`
  - 响应：`{ uploadId, receivedChunks }`
- `POST /upload/complete`
  - 请求：`{ uploadId }`
  - 响应：`{ projectId }`

### WebSocket
- 请求：
  - `slice.request`: `{ type, requestId, axis, index, color: { gain, clipPercent } }`
  - `trace.request`: `{ type, requestId, iline, xline }`
- 响应：
  - `slice.data`: `{ type, requestId, axis, index, source, matrix }`
  - `trace.data`: `{ type, requestId, iline, xline, trace }`
  - `progress`: `{ type, ...progressFields }`（由后端预计算广播）

## 3. 组件与职责

### 前端
- `UploadPanel`
  - 文件选择、分片上传、失败重试、上传进度展示
- `ViewerWorkspace`
  - 管理 `projectId` 会话、触发 slice/trace 请求、渲染三视图与 Trace 比较
- `api/http.ts`
  - 封装 upload 相关 API（init/chunk/status/complete）
- `api/ws.ts`
  - 建立与维护 WS 连接，暴露发送与订阅能力

### 后端
- `routes_upload.py`
  - 上传生命周期接口，完成后返回 `projectId`
- `routes_ws.py`
  - 处理 `slice.request`、`trace.request`，返回对应数据
- `PrecomputeService`
  - 上传完成后异步预计算并广播 `progress`

## 4. 关键数据流

1. 用户在前端选择 SEG-Y 文件。
2. 前端完成 init/chunk/status/complete，拿到 `projectId`。
3. 前端基于 `projectId` 建立 WS。
4. 用户操作三视图/Trace 时发送请求。
5. 后端返回数据，前端按 `requestId` 与视图上下文更新 UI。
6. 后端预计算进度通过 WS 广播到前端状态区。

## 5. 错误处理策略

- 上传失败（网络或分片校验）：
  - 停止当前上传队列，标出失败分片索引，支持单分片重试。
- WS 断开：
  - 显示“连接中断”，提供重连；重连后按当前游标自动重发三视图请求。
- 协议异常（字段缺失/类型错误）：
  - 丢弃该消息并记录日志，不阻断其他消息处理。

## 6. 测试与验收

### 联调验证顺序
1. 上传链路：真实文件可完成 init/chunk/complete 并拿到 `projectId`。
2. WS 连通：建立 `/ws/projects/{projectId}` 成功。
3. 三视图：能发送并收到 `slice.data`，视图有回显。
4. Trace：能发送并收到 `trace.data`，比较区有回显。
5. 进度：上传完成后可见 `progress` 变化。

### 验收标准
- 完整演示链路可走通：上传 → 进入 viewer → 三视图联动请求回显 → trace 对比 → 进度可见。
- 任一单点失败时，页面有明确反馈且可恢复，不发生白屏或主流程卡死。
