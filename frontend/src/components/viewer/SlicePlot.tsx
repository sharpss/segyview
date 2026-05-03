import React from 'react'

type Cursor = { iline: number; xline: number; time: number }

type SlicePlotProps = {
  title: string
  cursor: Cursor
  onMove: () => void
  onSelectTrace: () => void
}

export function SlicePlot({ title, cursor, onMove, onSelectTrace }: SlicePlotProps) {
  return (
    <section>
      <h3>{title}</h3>
      <p data-testid={`${title.toLowerCase()}-cursor`}>
        Cursor {cursor.iline}/{cursor.xline}/{cursor.time}
      </p>
      <button onClick={onMove}>Move {title}</button>
      <button onClick={onSelectTrace}>Select Trace {title}</button>
    </section>
  )
}
