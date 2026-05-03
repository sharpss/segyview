import React from 'react'
import '@testing-library/jest-dom/vitest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { UploadPanel } from '../../components/upload/UploadPanel'

const initUploadMock = vi.fn()
const uploadChunkMock = vi.fn()
const completeUploadMock = vi.fn()

vi.mock('../../api/http', () => ({
  initUpload: (...args: unknown[]) => initUploadMock(...args),
  uploadChunk: (...args: unknown[]) => uploadChunkMock(...args),
  completeUpload: (...args: unknown[]) => completeUploadMock(...args)
}))

describe('UploadPanel', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    initUploadMock.mockReset()
    uploadChunkMock.mockReset()
    completeUploadMock.mockReset()

    initUploadMock.mockResolvedValue({ uploadId: 'u1', totalChunks: 1 })
    uploadChunkMock.mockResolvedValue(undefined)
    completeUploadMock.mockResolvedValue({ projectId: 'p1' })

    const digestBuffer = new Uint8Array(32).buffer
    vi.spyOn(globalThis.crypto.subtle, 'digest').mockResolvedValue(digestBuffer)
  })

  it('uploads selected file and emits project id', async () => {
    const onProjectReady = vi.fn()
    render(<UploadPanel onProjectReady={onProjectReady} />)

    const file = new File(['ABC'], 'mini.segy', { type: 'application/octet-stream' })
    fireEvent.change(screen.getByLabelText('file-input'), { target: { files: [file] } })

    fireEvent.click(screen.getByRole('button', { name: /start upload/i }))

    await waitFor(() => expect(onProjectReady).toHaveBeenCalledWith('p1'))
    expect(initUploadMock).toHaveBeenCalledWith('mini.segy', 3, 3 * 1024 * 1024)
    expect(uploadChunkMock).toHaveBeenCalledTimes(1)
    expect(completeUploadMock).toHaveBeenCalledWith('u1')
    expect(screen.getByText('completed')).toBeInTheDocument()
  })
})
