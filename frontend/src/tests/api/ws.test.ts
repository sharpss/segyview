import { describe, expect, it, vi } from 'vitest'
import { connectProjectSocket } from '../../api/ws'

class MockSocket {
  static instances: MockSocket[] = []

  onmessage: ((event: MessageEvent) => void) | null = null
  sent: string[] = []
  closed = false

  constructor(public url: string) {
    MockSocket.instances.push(this)
  }

  send(payload: string) {
    this.sent.push(payload)
  }

  close() {
    this.closed = true
  }
}

describe('connectProjectSocket', () => {
  it('sends JSON payloads and publishes incoming messages', () => {
    vi.stubGlobal('WebSocket', MockSocket as unknown as typeof WebSocket)

    const client = connectProjectSocket('demo', { protocol: 'http:', host: 'localhost:5173' })
    const socket = MockSocket.instances.at(-1)
    if (!socket) {
      throw new Error('socket missing')
    }

    const listener = vi.fn()
    const unsubscribe = client.subscribe(listener)

    client.send({ type: 'slice.request', requestId: 'r1' })
    socket.onmessage?.({ data: JSON.stringify({ type: 'slice.data', requestId: 'r1' }) } as MessageEvent)
    unsubscribe()
    client.close()

    expect(socket.url).toBe('ws://localhost:5173/ws/projects/demo')
    expect(socket.sent).toEqual([JSON.stringify({ type: 'slice.request', requestId: 'r1' })])
    expect(listener).toHaveBeenCalledWith({ type: 'slice.data', requestId: 'r1' })
    expect(socket.closed).toBe(true)
  })
})
