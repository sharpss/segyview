import React from 'react'
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, it, expect } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { ViewerWorkspace } from '../../components/viewer/ViewerWorkspace'

afterEach(() => {
  cleanup()
})

describe('ViewerWorkspace', () => {
  it('renders three linked views', () => {
    render(<ViewerWorkspace />)
    expect(screen.getByText('Inline')).toBeInTheDocument()
    expect(screen.getByText('Crossline')).toBeInTheDocument()
    expect(screen.getByText('Timeslice')).toBeInTheDocument()
  })

  it('updates shared cursor across all views from inline move', () => {
    render(<ViewerWorkspace />)

    fireEvent.click(screen.getByRole('button', { name: 'Move Inline' }))

    expect(screen.getByTestId('inline-cursor')).toHaveTextContent('Cursor 1/1/1')
    expect(screen.getByTestId('crossline-cursor')).toHaveTextContent('Cursor 1/1/1')
    expect(screen.getByTestId('timeslice-cursor')).toHaveTextContent('Cursor 1/1/1')
  })

  it('applies crossline and timeslice movement deltas', () => {
    render(<ViewerWorkspace />)

    fireEvent.click(screen.getByRole('button', { name: 'Move Crossline' }))
    expect(screen.getByTestId('inline-cursor')).toHaveTextContent('Cursor 2/2/2')

    fireEvent.click(screen.getByRole('button', { name: 'Move Timeslice' }))
    expect(screen.getByTestId('inline-cursor')).toHaveTextContent('Cursor 5/5/5')
  })

  it('accumulates cursor updates across mixed view interactions', () => {
    render(<ViewerWorkspace />)

    fireEvent.click(screen.getByRole('button', { name: 'Move Inline' }))
    fireEvent.click(screen.getByRole('button', { name: 'Move Crossline' }))
    fireEvent.click(screen.getByRole('button', { name: 'Move Timeslice' }))

    expect(screen.getByTestId('inline-cursor')).toHaveTextContent('Cursor 6/6/6')
    expect(screen.getByTestId('crossline-cursor')).toHaveTextContent('Cursor 6/6/6')
    expect(screen.getByTestId('timeslice-cursor')).toHaveTextContent('Cursor 6/6/6')
  })

  it('updates color values from controls', () => {
    render(<ViewerWorkspace />)

    fireEvent.change(screen.getByLabelText('Gain'), { target: { value: '2.5' } })
    fireEvent.change(screen.getByLabelText('Clip'), { target: { value: '97.5' } })

    expect(screen.getByText('Gain: 2.5')).toBeInTheDocument()
    expect(screen.getByText('Clip: 97.5')).toBeInTheDocument()
  })

  it('adds traces from view click interaction', () => {
    render(<ViewerWorkspace />)

    fireEvent.click(screen.getByRole('button', { name: 'Select Trace Inline' }))

    expect(screen.getAllByTestId('trace-row')).toHaveLength(2)
  })

  it('keeps at most four traces when adding beyond boundary', () => {
    render(<ViewerWorkspace />)

    fireEvent.click(screen.getByRole('button', { name: 'Select Trace Inline' }))
    fireEvent.click(screen.getByRole('button', { name: 'Move Crossline' }))
    fireEvent.click(screen.getByRole('button', { name: 'Select Trace Crossline' }))
    fireEvent.click(screen.getByRole('button', { name: 'Move Timeslice' }))
    fireEvent.click(screen.getByRole('button', { name: 'Select Trace Timeslice' }))
    fireEvent.click(screen.getByRole('button', { name: 'Select Trace Inline' }))

    expect(screen.getAllByTestId('trace-row')).toHaveLength(4)
    expect(screen.getByText('6/6')).toBeInTheDocument()
    expect(screen.queryByText('10/20')).not.toBeInTheDocument()
  })

  it('keeps rendering stable when repeatedly adding same trace after cap', () => {
    render(<ViewerWorkspace />)

    fireEvent.click(screen.getByRole('button', { name: 'Select Trace Inline' }))
    fireEvent.click(screen.getByRole('button', { name: 'Select Trace Inline' }))
    fireEvent.click(screen.getByRole('button', { name: 'Select Trace Inline' }))
    fireEvent.click(screen.getByRole('button', { name: 'Select Trace Inline' }))
    fireEvent.click(screen.getByRole('button', { name: 'Select Trace Inline' }))

    expect(screen.getAllByTestId('trace-row')).toHaveLength(4)
    expect(screen.getAllByText('1/1')).toHaveLength(4)
  })

  it('blocks invalid manual trace input in workspace flow', () => {
    render(<ViewerWorkspace />)

    fireEvent.change(screen.getByLabelText('iline'), { target: { value: '-1' } })
    fireEvent.change(screen.getByLabelText('xline'), { target: { value: '40' } })

    const addButton = screen.getByRole('button', { name: 'Add Trace' })
    expect(addButton).toBeDisabled()

    fireEvent.click(addButton)
    expect(screen.getAllByTestId('trace-row')).toHaveLength(1)
  })

  it('adds traces from manual input interaction', () => {
    render(<ViewerWorkspace />)

    fireEvent.change(screen.getByLabelText('iline'), { target: { value: '30' } })
    fireEvent.change(screen.getByLabelText('xline'), { target: { value: '40' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add Trace' }))

    expect(screen.getByText('30/40')).toBeInTheDocument()
  })
})
