import React from 'react'
import { ManualTraceInput } from './ManualTraceInput'

export type TraceData = {
  id: string
  iline: number
  xline: number
  values: number[]
}

type TraceCompareModalProps = {
  traces: TraceData[]
  onAddTrace?: (iline: number, xline: number) => void
  traceLength?: number
}

export function TraceCompareModal({ traces, onAddTrace, traceLength = 0 }: TraceCompareModalProps) {
  const limited = traces.slice(0, 4)

  return (
    <section>
      <h3>Trace Compare</h3>
      {onAddTrace ? <ManualTraceInput onAdd={onAddTrace} /> : null}
      <p>trace-len: {traceLength}</p>
      {limited.map((trace) => (
        <div key={trace.id} data-testid="trace-row">
          {trace.iline}/{trace.xline}
        </div>
      ))}
    </section>
  )
}
