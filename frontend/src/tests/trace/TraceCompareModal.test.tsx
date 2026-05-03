import React from 'react'
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, it, expect, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { TraceCompareModal } from '../../components/trace/TraceCompareModal'

afterEach(() => {
  cleanup()
})

describe('TraceCompareModal', () => {
  it('limits selected traces to 4', () => {
    render(
      <TraceCompareModal
        traces={[
          { id: '1', iline: 1, xline: 1, values: [1] },
          { id: '2', iline: 2, xline: 2, values: [2] },
          { id: '3', iline: 3, xline: 3, values: [3] },
          { id: '4', iline: 4, xline: 4, values: [4] },
          { id: '5', iline: 5, xline: 5, values: [5] }
        ]}
      />
    )

    expect(screen.getAllByTestId('trace-row')).toHaveLength(4)
  })

  it('requires non-negative integer manual coordinates before adding', () => {
    const onAddTrace = vi.fn()
    render(<TraceCompareModal traces={[]} onAddTrace={onAddTrace} />)

    const addButton = screen.getByRole('button', { name: 'Add Trace' })

    fireEvent.change(screen.getByLabelText('iline'), { target: { value: '-1' } })
    fireEvent.change(screen.getByLabelText('xline'), { target: { value: '34' } })
    expect(addButton).toBeDisabled()

    fireEvent.change(screen.getByLabelText('iline'), { target: { value: '12.5' } })
    expect(addButton).toBeDisabled()

    fireEvent.change(screen.getByLabelText('iline'), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('xline'), { target: { value: '' } })
    expect(addButton).toBeDisabled()

    fireEvent.click(addButton)
    expect(onAddTrace).not.toHaveBeenCalled()
  })

  it('supports manual input callback for trace adding', () => {
    const onAddTrace = vi.fn()
    render(<TraceCompareModal traces={[]} onAddTrace={onAddTrace} />)

    fireEvent.change(screen.getByLabelText('iline'), { target: { value: '12' } })
    fireEvent.change(screen.getByLabelText('xline'), { target: { value: '34' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add Trace' }))

    expect(onAddTrace).toHaveBeenCalledWith(12, 34)
  })

  it('accepts whitespace-padded integers for manual coordinates', () => {
    const onAddTrace = vi.fn()
    render(<TraceCompareModal traces={[]} onAddTrace={onAddTrace} />)

    fireEvent.change(screen.getByLabelText('iline'), { target: { value: ' 12 ' } })
    fireEvent.change(screen.getByLabelText('xline'), { target: { value: ' 34 ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add Trace' }))

    expect(onAddTrace).toHaveBeenCalledWith(12, 34)
  })
})

