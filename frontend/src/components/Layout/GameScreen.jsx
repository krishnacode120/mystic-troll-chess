import React from 'react'
import Board2D from '../Board2D/Board2D.jsx'
import TrollDialogue from '../UI/TrollDialogue.jsx'
import ManaBar from '../UI/ManaBar.jsx'
import AudienceWidget from '../UI/AudienceWidget.jsx'
import EventLog from '../UI/EventLog.jsx'
import LichKingStatus from '../UI/LichKingStatus.jsx'
import MoveHistory from '../UI/MoveHistory.jsx'
import GameSummary from '../Analysis/GameSummary.jsx'
import { useGameStore } from '../../store/gameStore.js'
import { sounds } from '../../services/sounds.js'
import { motion } from 'framer-motion'

const DIFFICULTY_LABELS = {
  beginner:     { label: '🌱 Beginner',     delay: '2.5s think' },
  intermediate: { label: '⚔ Intermediate', delay: '1.2s think' },
  advanced:     { label: '🔥 Advanced',     delay: '0.3s think' },
}

export default function GameScreen() {
  const { playerColor, mode, vsAI, difficulty, isAIThinking, resetGame, gameOver, currentTurn } = useGameStore()
  const [soundOn, setSoundOn] = React.useState(true)
  const diff = DIFFICULTY_LABELS[difficulty] || DIFFICULTY_LABELS.intermediate

  const toggleSound = () => { sounds.enabled = !sounds.enabled; setSoundOn(sounds.enabled) }

  return (
    <div className="game-screen">
      {/* ── LEFT PANEL ── */}
      <motion.aside className="side-panel left-panel"
        initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4 }}>

        <div className="panel-header">
          <span className="panel-rune">⚗</span>
          <span className="panel-title">Mystic Troll Chess</span>
          <div className="panel-badges">
            <span className="panel-mode-badge">{mode.replace('_', ' ')}</span>
            {vsAI
              ? <span className="panel-diff-badge" title={diff.delay}>{diff.label}</span>
              : <span className="panel-pvp-badge">👥 PvP</span>
            }
          </div>
        </div>

        {/* PvP turn indicator */}
        {!vsAI && (
          <div className={`pvp-sidebar-turn pvp-turn-${currentTurn}`}>
            {currentTurn === 'white' ? '♙ White to move' : '♟ Black to move'}
          </div>
        )}

        <ManaBar color={playerColor} />
        <LichKingStatus />
        <AudienceWidget />

        <div className="bottom-controls">
          <button className="sound-btn" onClick={toggleSound}>
            {soundOn ? '🔊 Sound On' : '🔇 Sound Off'}
          </button>
          <button className="quit-btn" onClick={resetGame}>← Flee the arena</button>
        </div>
      </motion.aside>

      {/* ── BOARD ── */}
      <main className="board-area">
        <Board2D />

        {isAIThinking && (
          <motion.div className="ai-thinking" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <span className="ai-thinking-dots">
              🧌 <span>Troll is scheming</span>
              <span className="thinking-dot">.</span>
              <span className="thinking-dot">.</span>
              <span className="thinking-dot">.</span>
            </span>
          </motion.div>
        )}

        <TrollDialogue />
      </main>

      {/* ── RIGHT PANEL ── */}
      <motion.aside className="side-panel right-panel"
        initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4 }}>

        <MoveHistory />
        <EventLog />

        <div className="effect-legend">
          <div className="legend-title">Effect Legend</div>
          <div className="legend-item"><span className="legend-dot mine"></span> 💣 Mine — destroys both</div>
          <div className="legend-item"><span className="legend-dot trap"></span> 🕸️ Trap — freezes 2 turns</div>
          <div className="legend-item"><span className="legend-dot slippery"></span> ❄️ Slippery — slides away</div>
        </div>
      </motion.aside>

      {/* ── POST-GAME SUMMARY (replaces old GameOverModal) ── */}
      {gameOver && <GameSummary />}
    </div>
  )
}
