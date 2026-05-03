import { createStore } from 'zustand/vanilla'

type Cursor = { iline: number; xline: number; time: number }
type Color = { colormap: string; gain: number; clipPercent: number }

type ViewerState = {
  cursor: Cursor
  color: Color
  setCursor: (cursor: Cursor) => void
  setColor: (color: Partial<Color>) => void
}

export function createViewerStore() {
  return createStore<ViewerState>((set) => ({
    cursor: { iline: 0, xline: 0, time: 0 },
    color: { colormap: 'gray', gain: 1.0, clipPercent: 99.0 },
    setCursor: (cursor) => set({ cursor }),
    setColor: (color) => set((s) => ({ color: { ...s.color, ...color } }))
  }))
}
