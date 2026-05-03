export type WsPayload = Record<string, unknown>

type LocationInfo = Pick<Location, 'protocol' | 'host'>
type Listener = (payload: WsPayload) => void

export function connectProjectSocket(projectId: string, locationInfo: LocationInfo = window.location) {
  const trimmedProjectId = projectId.trim()
  if (!trimmedProjectId) {
    throw new Error('projectId is required')
  }

  const protocol = locationInfo.protocol === 'https:' ? 'wss:' : 'ws:'
  const encodedProjectId = encodeURIComponent(trimmedProjectId)
  const socketUrl = new URL(`/ws/projects/${encodedProjectId}`, `${protocol}//${locationInfo.host}`)
  const socket = new WebSocket(socketUrl.toString())
  const listeners = new Set<Listener>()

  socket.onmessage = (event) => {
    const parsed = JSON.parse(String(event.data)) as WsPayload
    listeners.forEach((listener) => listener(parsed))
  }

  return {
    send(payload: WsPayload) {
      socket.send(JSON.stringify(payload))
    },
    subscribe(listener: Listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    close() {
      socket.close()
    }
  }
}
