import React, { useMemo, useState } from 'react'

type ManualTraceInputProps = {
  onAdd: (iline: number, xline: number) => void
}

export function ManualTraceInput({ onAdd }: ManualTraceInputProps) {
  const [iline, setIline] = useState('')
  const [xline, setXline] = useState('')

  const parsed = useMemo(() => {
    const ilineText = iline.trim()
    const xlineText = xline.trim()
    const integerPattern = /^\d+$/
    const valid = integerPattern.test(ilineText) && integerPattern.test(xlineText)

    if (!valid) {
      return { ilineValue: 0, xlineValue: 0, valid }
    }

    return {
      ilineValue: Number.parseInt(ilineText, 10),
      xlineValue: Number.parseInt(xlineText, 10),
      valid
    }
  }, [iline, xline])

  return (
    <div>
      <input aria-label="iline" value={iline} onChange={(event) => setIline(event.target.value)} />
      <input aria-label="xline" value={xline} onChange={(event) => setXline(event.target.value)} />
      <button
        disabled={!parsed.valid}
        onClick={() => {
          if (!parsed.valid) {
            return
          }
          onAdd(parsed.ilineValue, parsed.xlineValue)
        }}
      >
        Add Trace
      </button>
    </div>
  )
}
