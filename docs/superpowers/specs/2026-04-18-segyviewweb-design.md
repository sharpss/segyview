# SegyViewWeb 设计文档（已确认版）

- 日期：2026-04-18
- 项目：SegyViewWeb
- 定位：单用户本地工具（前后端同机）
- 技术栈：
  - 后端：Python + FastAPI + segyio + numpy
  - 前端：React + TypeScript + Plotly.js / deck.gl
  - 数据传输：WebSocket（实时切片流式传输）
  - 部署：Docker + Nginx

## 1. 目标与范围

### 1.1 核心目标
构建一个支持大体量 SEG-Y 数据体浏览与分析的 Web 应用，实现：
- 大文件分块上传（>10GB）与断点续传
- inline / crossline / time slice 三视图联动
- 滑块切片实时切换（目标 500–1000ms）
- 色标控制（colormap、gain、clip 百分比）
- 最多 4 条道的波形对比

### 1.2 分期范围
- 一期（MVP）：
  - 上传+解析（含断点续传）
  - 三视图联动
  - 滑块实时切片
  - 色标控制
  - 波形对比（最多 4 道，三视图点选+手动输入 iline/xline）
- 二期：
  - FFT 振幅谱分析（可配置）
  - 导出 PNG + PDF
  - 性能与 UI 增强

## 2. 关键约束与设计原则

- 首版无鉴权（本地单用户）
- 数据按“项目持久化”保存，可下次继续
- SEG-Y header 支持自动识别与手动映射并存
- 上传后“先可看”，后台“渐进预计算”
- 运行环境需兼容普通笔记本与工作站：低配可用，高配自动提速
- 典型规模按约 1000 × 1000 × 3000 采样设计

## 3. 架构设计（推荐方案 C：混合流）

## 3.1 总体架构

### 前端（React + TypeScript）
- Upload Workspace：分块上传、断点续传、项目恢复
- Viewer Workspace：三视图联动、滑块控制、色标参数
- Trace Lab：最多 4 道波形对比（点选与手动输入）
- 可视化层：
  - Plotly：剖面图、波形、频谱图（第二期）
  - deck.gl：可选高性能纹理渲染路径

### 后端（FastAPI）
- Upload API：上传会话管理、分块接收、校验、合并
- Volume Service：基于 segyio/numpy 的切片与道读取
- Session WS Hub：实时切片与状态推送
- Precompute Worker：后台渐进构建 LOD 与统计信息
- Project Store：项目元数据、header 映射、显示参数、缓存版本

### 存储层（单机）
- 原始 SEG-Y 文件
- 项目元数据（建议 SQLite + JSON 字段）
- 缓存：磁盘缓存 + 内存 LRU 热缓存

### 部署
- Docker Compose：frontend + backend + nginx
- Nginx：静态资源托管、API/WS 反向代理与升级

## 3.2 方案选择对比
- A 纯按需切片：实现简单但大体量下稳定性不足
- B 全量预计算后浏览：浏览最稳但首次等待过长
- C 混合流（本方案）：先可看 + 后台渐进优化，平衡体验与复杂度

## 4. 核心数据流与接口约定

## 4.1 上传流（断点续传）
1) `POST /upload/init`
- 输入：文件名、总大小、chunkSize、可选文件哈希
- 输出：uploadId

2) `POST /upload/chunk`
- 输入：uploadId、chunkIndex、chunkHash、chunkBinary
- 行为：幂等写入；已存在且 hash 一致则直接确认

3) `GET /upload/status`
- 输入：uploadId
- 输出：已接收 chunk 列表/位图，用于断点续传

4) `POST /upload/complete`
- 输入：uploadId
- 行为：校验完整性、合并文件、创建 projectId
- 输出：projectId

## 4.2 解析流（自动识别 + 手动映射）
1) `POST /project/{id}/scan`
- 自动识别 inline/xline 字段与 dt、samples 等基础信息
- 返回识别结果与置信度

2) `POST /project/{id}/header-mapping`
- 人工提交 header 映射配置
- 更新项目配置并触发相关缓存失效

## 4.3 浏览流（WebSocket）
- 客户端发送 `slice.request`
  - 字段：axis(inline|crossline|timeslice)、index、viewport、colorParams
- 服务端返回 `slice.data`
  - 字段：2D 数据、统计范围、耗时、来源（cache/raw/lod）
- 后台状态推送 `precompute.progress`

## 4.4 波形与 FFT（二期扩展已预留）
- `trace.request`：根据点选或 iline/xline 返回道数据（最多 4 道）
- `fft.request`：参数化窗函数、零填充、频率范围，频率单位支持 Hz/ms 切换

## 5. 性能与缓存策略

### 5.1 目标
- 滑块交互切片更新：500–1000ms

### 5.2 分层缓存
- L1：内存 LRU（近期热点切片）
- L2：磁盘切片缓存（中间产物）
- L3：LOD 金字塔（后台渐进生成）

### 5.3 渐进优化策略
- 上传完成后立即可浏览原始切片
- 后台任务按优先级生成：
  1) 全局统计与显示范围建议
  2) 常用方向低分辨率层
  3) 更高层级与邻近预取索引
- 拖动滑块时预取邻近 index（±1, ±2）
- 高配机器可提高并行度与缓存上限；低配采用保守参数

## 6. 前端交互设计要点

- 三视图共享统一“当前定位状态”（iline/xline/time）
- 任一视图交互更新其余视图基准线/指示器
- 色标参数（colormap/gain/clip）统一由状态中心管理并广播
- 波形对比面板：
  - 支持三视图点选
  - 支持手动输入 iline/xline
  - 限制最多 4 道并可移除/替换

## 7. 容错与一致性

- 上传分块 hash 校验 + 幂等重传
- WS 断线自动重连与最后视图状态恢复
- header 映射变更后执行缓存版本递增与失效重建
- 对异常 SEG-Y 元信息返回明确诊断（字段缺失、映射冲突）

## 8. 测试与验收

## 8.1 测试范围
- 后端：
  - 切片正确性
  - header 映射生效与回归
  - 断点续传（中断/恢复/重复 chunk）
  - WS 消息协议与并发稳态
- 前端：
  - 三视图联动一致性
  - 色标控制正确性
  - 4 道波形选择/替换/清除
  - 页面刷新后的项目恢复

## 8.2 一期验收标准
- 可上传并续传 >10GB 文件
- 三视图联动显示正确
- 滑块切换稳定在 500–1000ms 目标区间
- 波形对比最多 4 道可用

## 9. 非目标（一期）

- 多用户并发协作
- 权限与审计体系
- 云对象存储与分布式计算
- 复杂报告编排导出

## 10. 后续规划（二期）

- FFT 分析全功能落地（可配置窗函数、零填充、频段）
- PNG + PDF 导出（含标题、色标、坐标轴）
- 更细粒度性能调优（瓦片化缓存、渲染路径优化）
