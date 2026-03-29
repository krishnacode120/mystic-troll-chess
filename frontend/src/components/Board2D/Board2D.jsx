import React, { useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react'
import { Chess } from 'chess.js'
import { motion, AnimatePresence } from 'framer-motion'
import { useGameStore } from '../../store/gameStore.js'
import { gameAPI } from '../../services/api.js'
import { sounds } from '../../services/sounds.js'
import PromotionDialog from '../UI/PromotionDialog.jsx'

const PIECE_UNICODE = {
  wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙',
  bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟',
}

const EFFECT_ICON  = { mine: '💣', trap: '🕸️', slippery: '❄️' }
const EFFECT_CLASS = { mine: 'eff-mine', trap: 'eff-trap', slippery: 'eff-slip' }
const FILES = ['a','b','c','d','e','f','g','h']

// AI thinking delays per difficulty (ms)
const AI_DELAYS = { beginner: 2500, intermediate: 1200, advanced: 300 }

function isPawnPromotion(chess, from, to) {
  const piece = chess.get(from)
  if (!piece || piece.type !== 'p') return false
  const toRank = parseInt(to[1])
  return (piece.color === 'w' && toRank === 8) || (piece.color === 'b' && toRank === 1)
}

export default function Board2D() {
  const {
    gameId, fen, playerColor, vsAI, difficulty,
    effects, frozenPieces, fogOfWar, currentTurn,
    applyState, pushDialogue, addEvent, setAIThinking, isAIThinking,
  } = useGameStore()

  const [chess]        = useState(() => new Chess())
  const [selected,     setSelected]     = useState(null)
  const [legalTargets, setLegalTargets] = useState([])
  const [lastMove,     setLastMove]     = useState(null)
  const [flipped,      setFlipped]      = useState(playerColor === 'black')
  const [checkSq,      setCheckSq]      = useState(null)
  const [promotion,    setPromotion]    = useState(null)
  const [animSq,       setAnimSq]       = useState(null)
  const autoOpenedGames = useRef(new Set())

  // Keep chess.js in sync with FEN before paint so clicks/legals never see a stale position
  useLayoutEffect(() => {
    try {
      chess.load(fen)
      if (chess.isCheck()) {
        const turn  = chess.turn()
        const board = chess.board()
        board.forEach((row, ri) => row.forEach((cell, ci) => {
          if (cell && cell.type === 'k' && cell.color === turn) {
            setCheckSq(FILES[ci] + (8 - ri))
          }
        }))
      } else {
        setCheckSq(null)
      }
    } catch {
      setCheckSq(null)
    }
  }, [fen, chess])

  const getLegalMoves = useCallback((sq) => {
    try {
      if (chess.fen() !== fen) chess.load(fen)
    } catch (_) {}
    const moves = chess.moves({ square: sq, verbose: true })
    return moves.map(m => m.to)
  }, [fen, chess])

  // ── PvP: determine if current click is allowed ──
  // vsAI=true:  only playerColor can click
  // vsAI=false: whoever's turn it is can click
  const canMovePiece = useCallback((piece) => {
    if (!piece) return false
    const chessColor = piece.color  // 'w' or 'b'
    if (vsAI) {
      return chessColor === playerColor[0] && chess.turn() === playerColor[0]
    } else {
      // PvP: allow whoever's turn it is
      return chess.turn() === chessColor
    }
  }, [vsAI, playerColor, fen])

  // ── Execute a validated move ──
  const executeMove = useCallback(async (moveUci, movingColor) => {
    setSelected(null); setLegalTargets([])
    const toSq = moveUci.slice(2, 4)
    setAnimSq(toSq); setTimeout(() => setAnimSq(null), 350)
    setLastMove({ from: moveUci.slice(0, 2), to: toSq })

    try {
      const res  = await gameAPI.makeMove(gameId, moveUci, movingColor)
      const data = res.data

      if (!data.success) {
        addEvent({ type: 'error', message: data.error || 'Invalid move' })
        sounds.illegal(); return
      }

      applyState(data.state)
      pushDialogue(data.dialogue)

      const efx = data.effect_events || []
      if      (data.state.game_over)                           sounds.checkmate()
      else if (efx.some(e => e.type === 'mine_triggered'))     sounds.mine()
      else if (efx.some(e => e.type === 'trap_triggered'))     sounds.trap()
      else if (efx.some(e => e.type === 'slippery_triggered')) sounds.slide()
      else if (data.is_check)                                  sounds.check()
      else if (data.captured_piece)                            sounds.capture()
      else                                                     sounds.move()

      efx.forEach(e => addEvent(e))
      ;(data.lich_events || []).forEach(e => addEvent(e))

      // ── AI response (only in vsAI mode) ──
      if (vsAI && !data.state.game_over) {
        const aiColor = playerColor === 'white' ? 'black' : 'white'
        if (data.state.turn === aiColor) {
          setAIThinking(true)
          const delay = AI_DELAYS[difficulty] ?? 1200
          await new Promise(r => setTimeout(r, delay))

          try {
            const aiRes  = await gameAPI.getAIMove(gameId)
            const aiMove = aiRes.data.move
            if (aiMove) {
              const aiFrom = aiMove.slice(0, 2)
              const aiTo   = aiMove.slice(2, 4)
              setLastMove({ from: aiFrom, to: aiTo })
              setAnimSq(aiTo); setTimeout(() => setAnimSq(null), 350)

              const aiResult = await gameAPI.makeMove(gameId, aiMove, aiColor)
              applyState(aiResult.data.state)
              pushDialogue(aiResult.data.dialogue)

              const aiEfx = aiResult.data.effect_events || []
              if      (aiResult.data.state.game_over)               sounds.checkmate()
              else if (aiEfx.some(e => e.type === 'mine_triggered')) sounds.mine()
              else if (aiEfx.some(e => e.type === 'trap_triggered')) sounds.trap()
              else if (aiResult.data.is_check)                       sounds.check()
              else if (aiResult.data.captured_piece)                 sounds.capture()
              else                                                   sounds.move()

              aiEfx.forEach(e => addEvent(e))
              ;(aiResult.data.lich_events || []).forEach(e => addEvent(e))
            }
          } finally {
            setAIThinking(false)
          }
        }
      }
    } catch (err) {
      console.error('Move error:', err)
      const status = err.response?.status
      const msg = status === 404
        ? '⚠ Session expired — start a new game. Run backend without --reload!'
        : `Move failed: ${err.response?.data?.detail || err.message}`
      addEvent({ type: 'error', message: msg })
      sounds.illegal()
    }
  }, [gameId, playerColor, vsAI, difficulty, applyState, pushDialogue, addEvent, setAIThinking])

  // ── Square click handler ──
  const handleSquareClick = useCallback((sq) => {
    if (isAIThinking || !gameId || promotion) return

    const piece = chess.get(sq)

    // Select phase
    if (!selected) {
      if (!piece) return
      if (!canMovePiece(piece)) return
      if (frozenPieces[sq]) {
        addEvent({ type: 'warning', message: `Piece on ${sq} frozen for ${frozenPieces[sq]} turn(s)!` })
        sounds.illegal(); return
      }
      const targets = getLegalMoves(sq)
      if (!targets.length) return
      setSelected(sq); setLegalTargets(targets); sounds.select()
      return
    }

    // Deselect
    if (selected === sq) { setSelected(null); setLegalTargets([]); return }

    // Re-select own piece
    if (piece && canMovePiece(piece)) {
      const targets = getLegalMoves(sq)
      setSelected(sq); setLegalTargets(targets); sounds.select(); return
    }

    // Try move
    if (!legalTargets.includes(sq)) {
      sounds.illegal(); setSelected(null); setLegalTargets([]); return
    }

    // Promotion check
    if (isPawnPromotion(chess, selected, sq)) {
      setPromotion({ from: selected, to: sq }); setSelected(null); setLegalTargets([]); return
    }

    // Determine who is moving (PvP: whoever's turn it is)
    const movingColor = vsAI ? playerColor : (chess.turn() === 'w' ? 'white' : 'black')
    executeMove(selected + sq, movingColor)
  }, [selected, legalTargets, chess, gameId, isAIThinking, frozenPieces, promotion,
      canMovePiece, getLegalMoves, executeMove, vsAI, playerColor])

  const handlePromotion = useCallback((piece) => {
    if (!promotion) return
    const movingColor = vsAI ? playerColor : (chess.turn() === 'w' ? 'white' : 'black')
    const uci = promotion.from + promotion.to + piece
    setPromotion(null)
    executeMove(uci, movingColor)
  }, [promotion, executeMove, vsAI, playerColor, chess])

  const board  = chess.board()
  const ranks  = flipped ? [0,1,2,3,4,5,6,7] : [7,6,5,4,3,2,1,0]
  const files  = flipped ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7]

  useEffect(() => {
    if (!gameId || !vsAI || playerColor !== 'black' || isAIThinking) return
    if (currentTurn !== 'white' || chess.turn() !== 'w') return
    if (autoOpenedGames.current.has(gameId)) return

    autoOpenedGames.current.add(gameId)
    setAIThinking(true)

    const runOpeningMove = async () => {
      const delay = AI_DELAYS[difficulty] ?? 1200
      await new Promise((resolve) => setTimeout(resolve, delay))

      try {
        const aiRes = await gameAPI.getAIMove(gameId)
        const aiMove = aiRes.data.move
        if (!aiMove) return

        const aiColor = 'white'
        const aiFrom = aiMove.slice(0, 2)
        const aiTo = aiMove.slice(2, 4)
        setLastMove({ from: aiFrom, to: aiTo })
        setAnimSq(aiTo)
        setTimeout(() => setAnimSq(null), 350)

        const aiResult = await gameAPI.makeMove(gameId, aiMove, aiColor)
        applyState(aiResult.data.state)
        pushDialogue(aiResult.data.dialogue)

        const aiEfx = aiResult.data.effect_events || []
        if (aiResult.data.state.game_over) sounds.checkmate()
        else if (aiEfx.some((e) => e.type === 'mine_triggered')) sounds.mine()
        else if (aiEfx.some((e) => e.type === 'trap_triggered')) sounds.trap()
        else if (aiResult.data.is_check) sounds.check()
        else if (aiResult.data.captured_piece) sounds.capture()
        else sounds.move()

        aiEfx.forEach((e) => addEvent(e))
        ;(aiResult.data.lich_events || []).forEach((e) => addEvent(e))
      } catch (err) {
        console.error('Opening AI move error:', err)
        addEvent({ type: 'error', message: `Opening move failed: ${err.response?.data?.detail || err.message}` })
        autoOpenedGames.current.delete(gameId)
      } finally {
        setAIThinking(false)
      }
    }

    runOpeningMove()
  }, [gameId, vsAI, playerColor, currentTurn, isAIThinking, difficulty, chess, applyState, pushDialogue, addEvent, setAIThinking])

  return (
    <div className="board2d-wrapper">
      <div className="board2d-container">
        <button className="flip-btn" onClick={() => setFlipped(f => !f)} title="Flip board">⇅</button>

        {/* PvP turn indicator */}
        {!vsAI && (
          <div className="pvp-turn-badge">
            {chess.turn() === 'w' ? '♙ White to move' : '♟ Black to move'}
          </div>
        )}

        <div className="rank-labels">
          {ranks.map(r => <div key={r} className="rank-label">{r + 1}</div>)}
        </div>

        <div className="board2d-grid">
          {ranks.map(rankIdx =>
            files.map(fileIdx => {
              const sq    = FILES[fileIdx] + (rankIdx + 1)
              const piece = board[7 - rankIdx]?.[fileIdx]
              const isLight = (rankIdx + fileIdx) % 2 === 0

              const isSelected = selected === sq
              const isLegal    = legalTargets.includes(sq)
              const isLastFrom = lastMove?.from === sq
              const isLastTo   = lastMove?.to === sq
              const isCheckSq  = checkSq === sq
              const isAnimTo   = animSq === sq
              const effect     = effects[sq]
              const isFrozen   = !!frozenPieces[sq]

              // Fog-of-war hides enemy pieces only in vs AI; in PvP both players share one screen
              const hideFogEnemy = fogOfWar && vsAI && piece.color !== playerColor[0]
              const showPiece = piece && !hideFogEnemy
              const pieceKey  = showPiece ? `${piece.color}${piece.type.toUpperCase()}` : null
              const pieceChar = pieceKey ? PIECE_UNICODE[pieceKey] : null

              let sqClass = `sq ${isLight ? 'sq-light' : 'sq-dark'}`
              if (isSelected)              sqClass += ' sq-selected'
              else if (isLastFrom || isLastTo) sqClass += ' sq-last-move'
              if (isCheckSq)               sqClass += ' sq-check'
              if (isAnimTo)                sqClass += ' sq-anim-land'

              return (
                <div key={sq} className={sqClass} onClick={() => handleSquareClick(sq)}>
                  {isLegal && (
                    <div className={`legal-indicator ${piece && showPiece ? 'legal-capture' : 'legal-dot'}`} />
                  )}
                  {effect && (
                    <div className={`effect-badge ${EFFECT_CLASS[effect.type] || ''}`}>
                      {EFFECT_ICON[effect.type]}
                    </div>
                  )}
                  {pieceChar && (
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={`${sq}-${pieceChar}`}
                        className={`piece piece-${piece.color}${isFrozen ? ' piece-frozen' : ''}`}
                        initial={{ scale: 0.6, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1, y: [0, -3, 0] }}
                        exit={{ scale: 0.5, opacity: 0 }}
                        transition={{ duration: 0.18, y: { duration: 2, repeat: Infinity, ease: 'easeInOut' } }}
                      >
                        {pieceChar}
                        {isFrozen && <span className="frozen-overlay">❄</span>}
                      </motion.div>
                    </AnimatePresence>
                  )}
                  {fogOfWar && vsAI && piece && piece.color !== playerColor[0] && (
                    <div className="fog-overlay" />
                  )}
                </div>
              )
            })
          )}
        </div>

        <div className="file-labels">
          {files.map(f => <div key={f} className="file-label">{FILES[f]}</div>)}
        </div>
      </div>

      {promotion && (
        <PromotionDialog
          color={vsAI ? playerColor : (chess.turn() === 'w' ? 'white' : 'black')}
          onSelect={handlePromotion}
          onCancel={() => setPromotion(null)}
        />
      )}
    </div>
  )
}
