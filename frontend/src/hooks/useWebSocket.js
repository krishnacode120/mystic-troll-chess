import { useEffect, useRef, useCallback } from 'react'
import { useGameStore } from '../store/gameStore.js'
import { wsService } from '../services/websocket.js'

export function useWebSocket() {
  const {
    gameId, playerColor, vsAI,
    applyState, pushDialogue, addEvent, setAIThinking,
  } = useGameStore()

  const connected = useRef(false)

  const handleMessage = useCallback((data) => {
    switch (data.type) {
      case 'move_result':
      case 'ai_move':
        if (data.state) applyState(data.state)
        if (data.dialogue) pushDialogue(data.dialogue)
        if (data.effect_events?.length) {
          data.effect_events.forEach(e => addEvent(e))
        }
        if (data.lich_events?.length) {
          data.lich_events.forEach(e => addEvent(e))
        }
        if (data.type === 'ai_move') setAIThinking(false)
        break

      case 'ability_result':
        if (data.revealed) {
          data.revealed.forEach(r => addEvent({ type: 'reveal', ...r, message: `Revealed ${r.type} at ${r.square}` }))
        }
        if (data.message) addEvent({ type: 'ability', message: data.message })
        break

      case 'state':
        if (data.state) applyState(data.state)
        break

      case 'error':
        addEvent({ type: 'error', message: data.message })
        break

      case 'pong':
        break

      default:
        console.log('[WS] Unknown message type:', data.type)
    }
  }, [applyState, pushDialogue, addEvent, setAIThinking])

  useEffect(() => {
    if (!gameId || connected.current) return

    wsService.connect(gameId, handleMessage)
    connected.current = true

    // Heartbeat ping every 25s
    const ping = setInterval(() => {
      if (wsService.isConnected()) {
        wsService.requestState()
      }
    }, 25000)

    return () => {
      clearInterval(ping)
      wsService.disconnect()
      connected.current = false
    }
  }, [gameId, handleMessage])

  const sendMove = useCallback((moveUci) => {
    if (!wsService.isConnected()) return false
    if (vsAI) setAIThinking(true)
    wsService.sendMove(moveUci, playerColor, vsAI)
    return true
  }, [playerColor, vsAI, setAIThinking])

  return { sendMove, isConnected: wsService.isConnected }
}
