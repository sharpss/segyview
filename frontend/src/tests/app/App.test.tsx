import React from 'react'
import '@testing-library/jest-dom/vitest'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import App from '../../App'

describe('App', () => {
  it('renders upload and viewer controls', () => {
    render(<App />)

    expect(screen.getByRole('button', { name: /start upload/i })).toBeInTheDocument()
    expect(screen.getByText('Inline')).toBeInTheDocument()
    expect(screen.getByLabelText('Gain')).toBeInTheDocument()
  })
})
