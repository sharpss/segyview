export type UploadInitResponse = {
  uploadId: string
  totalChunks: number
}

export type UploadStatusResponse = {
  uploadId: string
  receivedChunks: number[]
}

export type UploadCompleteResponse = {
  projectId: string
}

export async function initUpload(fileName: string, fileSize: number, chunkSize: number): Promise<UploadInitResponse> {
  const response = await fetch('/upload/init', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fileName, fileSize, chunkSize })
  })

  if (!response.ok) {
    throw new Error(`init upload failed: ${response.status}`)
  }

  return response.json()
}

export async function uploadChunk(uploadId: string, chunkIndex: number, chunkHash: string, chunk: Blob): Promise<void> {
  const form = new FormData()
  form.append('uploadId', uploadId)
  form.append('chunkIndex', String(chunkIndex))
  form.append('chunkHash', chunkHash)
  form.append('chunk', chunk)

  const response = await fetch('/upload/chunk', {
    method: 'POST',
    body: form
  })

  if (!response.ok) {
    throw new Error(`upload chunk failed: ${response.status}`)
  }
}

export async function getUploadStatus(uploadId: string): Promise<UploadStatusResponse> {
  const response = await fetch(`/upload/status?uploadId=${encodeURIComponent(uploadId)}`)

  if (!response.ok) {
    throw new Error(`upload status failed: ${response.status}`)
  }

  return response.json()
}

export async function completeUpload(uploadId: string): Promise<UploadCompleteResponse> {
  const response = await fetch('/upload/complete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uploadId })
  })

  if (!response.ok) {
    throw new Error(`complete upload failed: ${response.status}`)
  }

  return response.json()
}
