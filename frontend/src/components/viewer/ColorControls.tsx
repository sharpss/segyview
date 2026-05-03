import React from 'react'

type ColorControlsProps = {
  gain: number
  clipPercent: number
  onGainChange: (value: number) => void
  onClipChange: (value: number) => void
}

export function ColorControls({ gain, clipPercent, onGainChange, onClipChange }: ColorControlsProps) {
  return (
    <section>
      <label htmlFor="gain">Gain</label>
      <input
        id="gain"
        type="range"
        min="0.1"
        max="5"
        step="0.1"
        value={gain}
        onChange={(event) => onGainChange(Number(event.target.value))}
      />
      <p>Gain: {gain.toFixed(1)}</p>

      <label htmlFor="clip">Clip</label>
      <input
        id="clip"
        type="range"
        min="90"
        max="100"
        step="0.1"
        value={clipPercent}
        onChange={(event) => onClipChange(Number(event.target.value))}
      />
      <p>Clip: {clipPercent.toFixed(1)}</p>
    </section>
  )
}
