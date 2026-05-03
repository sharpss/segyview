import React, { useState } from 'react'
import { UploadPanel } from './components/upload/UploadPanel'
import { ViewerWorkspace } from './components/viewer/ViewerWorkspace'

export default function App() {
  const [projectId, setProjectId] = useState('')

  return (
    <main>
      <UploadPanel onProjectReady={setProjectId} />
      <ViewerWorkspace projectId={projectId} />
    </main>
  )
}
