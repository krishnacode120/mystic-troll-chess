import { useState, useCallback } from 'react'
import { Chess } from 'chess.js'
import { useGameStore } from '../store/gameStore.js'
import { gameAPI } from '../services/api.js'

export function useChess() {
  const {
    gameId, fen, playerColor, vsAI, trollPersonality,
    selectedSquare, frozenPieces,
    setSelectedSquare, applyState, pushDialogue, addEvent, setAIThinking,
  } = useGameStore()

  const [legalMoves, setLegalMoves] = useState([])

  const chess = new Chess(fen)

  const getLegalMovesFrom = useCallback((square) => {
    const moves = chess.moves({ square, verbose: true })
    return moves.map(m => m.to)
  }, [fen])

  const handleSquareClick = useCallback(async (square) => {
    if (!gameId) return

    // Frozen piece check (client-side hint)
    if (frozenPieces[square]) {
      addEvent({ type: 'warning', message: `Piece on ${square} is frozen!` })
      return
    }

    // First click — select piece
    if (!selectedSquare) {
      const piece = chess.get(square)
      if (!piece) return
      const isMyPiece = (playerColor === 'white' && piece.color === 'w') ||
                        (playerColor === 'black' && piece.color === 'b')
      if (!isMyPiece) return

      setSelectedSquare(square)
      setLegalMoves(getLegalMovesFrom(square))
      return
    }

    // Second click — attempt move
    if (selectedSquare === square) {
      setSelectedSquare(null)
      setLegalMoves([])
      return
    }

    // Click on another own piece
    const piece = chess.get(square)
    if (piece) {
      const isMyPiece = (playerColor === 'white' && piece.color === 'w') ||
                        (playerColor === 'black' && piece.color === 'b')
      if (isMyPiece) {
        setSelectedSquare(square)
        setLegalMoves(getLegalMovesFrom(square))
        return
      }
    }

    // Attempt to move
    const moveUci = selectedSquare + square
    setSelectedSquare(null)
    setLegalMoves([])

    try {
      const res = await gameAPI.makeMove(gameId, moveUci, playerColor)
      const data = res.data

      if (!data.success) {
        addEvent({ type: 'error', message: data.error || 'Invalid move' })
        return
      }

      applyState(data.state)
      pushDialogue(data.dialogue)

      // Log effect events
      if (data.effect_events?.length) {
        data.effect_events.forEach(e => addEvent(e))
      }
      if (data.lich_events?.length) {
        data.lich_events.forEach(e => addEvent(e))
      }

      // AI move
      if (vsAI && !data.state.game_over && data.state.turn !== playerColor[0]) {
        setAIThinking(true)
        try {
          const aiRes = await gameAPI.getAIMove(gameId, 8)
          const aiMove = aiRes.data.move
          if (aiMove) {
            const aiMoveRes = await gameAPI.makeMove(gameId, aiMove, playerColor === 'white' ? 'black' : 'white')
            applyState(aiMoveRes.data.state)
            pushDialogue(aiMoveRes.data.dialogue)
            if (aiMoveRes.data.effect_events?.length) {
              aiMoveRes.data.effect_events.forEach(e => addEvent(e))
            }
          }
        } finally {
          setAIThinking(false)
        }
      }
    } catch (err) {
      console.error('Move failed:', err)
      addEvent({ type: 'error', message: 'Move request failed' })
    }
  }, [gameId, selectedSquare, fen, playerColor, frozenPieces, vsAI])

  const useAbility = useCallback(async (ability, targetSquare = null) => {
    if (!gameId) return
    try {
      const res = await gameAPI.useAbility(gameId, ability, playerColor, targetSquare)
      const data = res.data
      if (data.success) {
        addEvent({ type: 'ability', ability, message: data.message || `${ability} used!` })
        if (data.revealed) {
          data.revealed.forEach(r => addEvent({ type: 'reveal', ...r }))
        }
      } else {
        addEvent({ type: 'error', message: data.error || 'Cannot use ability' })
      }
    } catch (err) {
      addEvent({ type: 'error', message: 'Ability failed' })
    }
  }, [gameId, playerColor])

  return {
    chess,
    legalMoves,
    handleSquareClick,
    useAbility,
  }
}
