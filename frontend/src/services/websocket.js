let socket = null
const listeners = {}

export const wsService = {
  connect(gameId, onMessage) {
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const host = window.location.host
    socket = new WebSocket(`${protocol}://${host}/ws/game/${gameId}`)

    socket.onopen = () => console.log('[WS] Connected:', gameId)
    socket.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data)
        onMessage(data)
      } catch (err) {
        console.error('[WS] Parse error:', err)
      }
    }
    socket.onclose = () => console.log('[WS] Disconnected')
    socket.onerror = (e) => console.error('[WS] Error:', e)
  },

  sendMove(moveUci, color, vsAI = true, skillLevel = 8) {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({
        type: 'move',
        move: moveUci,
        color,
        vs_ai: vsAI,
        skill_level: skillLevel,
      }))
    }
  },

  requestState() {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'state' }))
    }
  },

  disconnect() {
    if (socket) {
      socket.close()
      socket = null
    }
  },

  isConnected() {
    return socket?.readyState === WebSocket.OPEN
  },
}
