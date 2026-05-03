import React, { useState } from 'react'
import { completeUpload, initUpload, uploadChunk } from '../../api/http'

type UploadPanelProps = {
  onProjectReady?: (projectId: string) => void
}

async function computeSha256Hex(blob: Blob): Promise<string> {
  const bytes = await new Response(blob).arrayBuffer()
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')
}

export function UploadPanel({ onProjectReady }: UploadPanelProps) {
  const [file, setFile] = useState<File | null>(null)
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')

  const startUpload = async () => {
    if (!file) {
      return
    }

    setError('')
    setStatus('running')

    try {
      const chunkSize = 3 * 1024 * 1024
      const init = await initUpload(file.name, file.size, chunkSize)

      for (let index = 0; index < init.totalChunks; index += 1) {
        const start = index * chunkSize
        const end = Math.min(start + chunkSize, file.size)
        const chunk = file.slice(start, end)
        const chunkHash = await computeSha256Hex(chunk)
        await uploadChunk(init.uploadId, index, chunkHash, chunk)
      }

      const completed = await completeUpload(init.uploadId)
      onProjectReady?.(completed.projectId)
      setStatus('completed')
    } catch (cause) {
      setStatus('failed')
      setError(cause instanceof Error ? cause.message : 'upload failed')
    }
  }

  return (
    <section>
      <input
        aria-label="file-input"
        type="file"
        onChange={(event) => setFile(event.target.files?.[0] ?? null)}
      />
      <button onClick={startUpload} disabled={!file || status === 'running'}>
        Start Upload
      </button>
      <p>{status}</p>
      {error ? <p>{error}</p> : null}
    </section>
  )
}
