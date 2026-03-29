import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { useGameStore } from '../../store/gameStore.js'
import AnalysisPanel from './AnalysisPanel.jsx'

const WINNER_CONFIG = {
  white: { icon: 'White', title: 'White Wins', sub: 'The light side controls the final square.', color: '#e8d5b0' },
  black: { icon: 'Black', title: 'Black Wins', sub: 'The shadows close over the board.', color: '#8b5c2a' },
  draw: { icon: 'Draw', title: 'Draw', sub: 'Neither side could break through.', color: '#a3a3a3' },
  null: { icon: 'Game', title: 'Game Over', sub: '', color: '#c9a227' },
}

export default function GameSummary() {
  const { gameOver, winner, moveHistory, resetGame, rematchGame } = useGameStore()
  const [rematchBusy, setRematchBusy] = useState(false)
  const [rematchErr, setRematchErr] = useState(null)

  if (!gameOver) return null

  const onRematch = async () => {
    setRematchErr(null)
    setRematchBusy(true)
    try {
      await rematchGame()
    } catch (e) {
      console.error(e)
      setRematchErr(e.response?.data?.detail || e.message || 'Could not start rematch.')
    } finally {
      setRematchBusy(false)
    }
  }

  const cfg = WINNER_CONFIG[winner] || WINNER_CONFIG.null

  return (
    <motion.div className="game-summary-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <motion.div
        className="game-summary-modal"
        initial={{ scale: 0.75, y: 40 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 180, damping: 18 }}
      >
        <div className="summary-badge">{cfg.icon}</div>
        <h2 className="summary-title" style={{ color: cfg.color }}>{cfg.title}</h2>
        <p className="summary-sub">{cfg.sub}</p>

        <div className="summary-stats">
          <div className="summary-stat">
            <span className="stat-label">Half-moves</span>
            <span className="stat-value">{moveHistory.length}</span>
          </div>
          <div className="summary-stat">
            <span className="stat-label">Result</span>
            <span className="stat-value" style={{ color: cfg.color }}>
              {winner === 'white' ? '1-0' : winner === 'black' ? '0-1' : '1/2-1/2'}
            </span>
          </div>
        </div>

        <AnalysisPanel />

        {rematchErr && <div className="summary-rematch-error">{rematchErr}</div>}

        <div className="summary-buttons">
          <button
            type="button"
            className="btn-primary"
            disabled={rematchBusy}
            onClick={onRematch}
          >
            {rematchBusy ? 'Summoning board…' : '⚔ Rematch'}
          </button>
          <button type="button" className="btn-secondary" onClick={resetGame} disabled={rematchBusy}>
            ← Main menu
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}
