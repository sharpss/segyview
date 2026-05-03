import { describe, it, expect } from 'vitest'
import { createViewerStore } from '../../state/viewerStore'

describe('viewerStore', () => {
  it('updates all cursor axes together', () => {
    const store = createViewerStore()
    store.getState().setCursor({ iline: 10, xline: 20, time: 300 })
    expect(store.getState().cursor).toEqual({ iline: 10, xline: 20, time: 300 })
  })

  it('merges color updates', () => {
    const store = createViewerStore()
    store.getState().setColor({ gain: 2.2 })
    expect(store.getState().color).toEqual({ colormap: 'gray', gain: 2.2, clipPercent: 99.0 })
  })
})
