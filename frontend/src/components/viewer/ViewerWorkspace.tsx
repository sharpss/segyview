import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { SlicePlot } from './SlicePlot'
import { ColorControls } from './ColorControls'
import { TraceCompareModal, type TraceData } from '../trace/TraceCompareModal'
import { createViewerStore } from '../../state/viewerStore'
import { connectProjectSocket } from '../../api/ws'

type ViewerWorkspaceProps = {
  projectId?: string
}

export function ViewerWorkspace({ projectId = '' }: ViewerWorkspaceProps) {
  const storeRef = useRef<ReturnType<typeof createViewerStore> | null>(null)
  const nextTraceId = useRef(0)
  const socketRef = useRef<ReturnType<typeof connectProjectSocket> | null>(null)

  if (storeRef.current === null) {
    storeRef.current = createViewerStore()
  }

  const store = storeRef.current
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState)
  const [selectedTraces, setSelectedTraces] = useState<TraceData[]>([{ id: 'a', iline: 10, xline: 20, values: [0, 1, 0] }])
  const [sliceSource, setSliceSource] = useState('')
  const [traceLength, setTraceLength] = useState(0)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    if (!projectId) {
      socketRef.current?.close()
      socketRef.current = null
      setSliceSource('')
      setTraceLength(0)
      setProgress(0)
      return
    }

    const client = connectProjectSocket(projectId)
    socketRef.current = client

    const unsubscribe = client.subscribe((payload) => {
      if (payload.type === 'slice.data') {
        setSliceSource(String(payload.source ?? ''))
      }
      if (payload.type === 'trace.data') {
        const trace = Array.isArray(payload.trace) ? payload.trace : []
        setTraceLength(trace.length)
      }
      if (payload.type === 'progress' || payload.type === 'precompute.progress') {
        setProgress(Number(payload.progress ?? 0))
      }
    })

    return () => {
      unsubscribe()
      client.close()
      if (socketRef.current === client) {
        socketRef.current = null
      }
    }
  }, [projectId])

  const sendSliceRequest = (axis: 'inline' | 'crossline' | 'timeslice', index: number) => {
    socketRef.current?.send({
      type: 'slice.request',
      requestId: `${axis}-${index}`,
      axis,
      index,
      color: {
        gain: state.color.gain,
        clipPercent: state.color.clipPercent
      }
    })
  }

  const appendTrace = (iline: number, xline: number) => {
    nextTraceId.current += 1
    const id = `trace-${nextTraceId.current}`

    setSelectedTraces((current) => {
      const next = [...current, { id, iline, xline, values: [iline, xline] }]
      return next.slice(-4)
    })

    socketRef.current?.send({
      type: 'trace.request',
      requestId: `trace-${iline}-${xline}`,
      iline,
      xline
    })
  }

  return (
    <section>
      <SlicePlot
        title="Inline"
        cursor={state.cursor}
        onMove={() => {
          const nextCursor = {
            iline: state.cursor.iline + 1,
            xline: state.cursor.xline + 1,
            time: state.cursor.time + 1
          }
          state.setCursor(nextCursor)
          sendSliceRequest('inline', nextCursor.iline)
        }}
        onSelectTrace={() => appendTrace(state.cursor.iline + 1, state.cursor.xline + 1)}
      />
      <SlicePlot
        title="Crossline"
        cursor={state.cursor}
        onMove={() => {
          const nextCursor = {
            iline: state.cursor.iline + 2,
            xline: state.cursor.xline + 2,
            time: state.cursor.time + 2
          }
          state.setCursor(nextCursor)
          sendSliceRequest('crossline', nextCursor.xline)
        }}
        onSelectTrace={() => appendTrace(state.cursor.iline + 2, state.cursor.xline + 2)}
      />
      <SlicePlot
        title="Timeslice"
        cursor={state.cursor}
        onMove={() => {
          const nextCursor = {
            iline: state.cursor.iline + 3,
            xline: state.cursor.xline + 3,
            time: state.cursor.time + 3
          }
          state.setCursor(nextCursor)
          sendSliceRequest('timeslice', nextCursor.time)
        }}
        onSelectTrace={() => appendTrace(state.cursor.iline + 3, state.cursor.xline + 3)}
      />
      <ColorControls
        gain={state.color.gain}
        clipPercent={state.color.clipPercent}
        onGainChange={(gain) => state.setColor({ gain })}
        onClipChange={(clipPercent) => state.setColor({ clipPercent })}
      />
      <TraceCompareModal traces={selectedTraces} onAddTrace={appendTrace} traceLength={traceLength} />
      <p>source: {sliceSource}</p>
      <p>progress: {progress}</p>
    </section>
  )
}
