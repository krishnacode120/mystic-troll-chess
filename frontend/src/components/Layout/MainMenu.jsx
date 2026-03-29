import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { useGameStore } from '../../store/gameStore.js'
import { gameAPI } from '../../services/api.js'

const MODES = [
  { id: 'classic',      name: 'Classic',      icon: '♟️', desc: 'Standard chess. Mostly.' },
  { id: 'mystic_chaos', name: 'Mystic Chaos',  icon: '🌀', desc: 'Mines, traps & slippery tiles.' },
  { id: 'troll_mode',   name: 'Troll Mode',    icon: '🧌', desc: 'Extra loud commentary.' },
  { id: 'fog_of_war',  name: 'Fog of War',    icon: '🌫️', desc: 'Enemy pieces hide in mist.' },
  { id: 'boss_mode',   name: 'Boss Mode',     icon: '☠️', desc: 'Fight the Lich King.' },
]

const PERSONALITIES = [
  { id: 'grumpy',   name: 'Grumgor',   icon: '😤', desc: 'Sarcastic, barely tolerant.' },
  { id: 'wise',     name: 'Sagewhisker', icon: '🧙', desc: 'Cryptic proverbs, endless judgment.' },
  { id: 'cheerful', name: 'Bumpkin',   icon: '😄', desc: 'Delighted by everything.' },
  { id: 'cowardly', name: 'Flinch',    icon: '😰', desc: 'Terrified. Of everything.' },
  { id: 'boastful', name: 'Brago',     icon: '🎭', desc: 'Talks about himself. Constantly.' },
]

const DIFFICULTIES = [
  {
    id:    'beginner',
    name:  'Beginner',
    elo:   '~800 ELO',
    icon:  '🌱',
    color: '#4ade80',
    desc:  'Makes mistakes. Good for learning.',
  },
  {
    id:    'intermediate',
    name:  'Intermediate',
    elo:   '~1500 ELO',
    icon:  '⚔️',
    color: '#f59e0b',
    desc:  'Solid play. A real challenge.',
  },
  {
    id:    'advanced',
    name:  'Advanced',
    elo:   '~2000 ELO',
    icon:  '🔥',
    color: '#f87171',
    desc:  'Near-perfect moves. Good luck.',
  },
]

export default function MainMenu() {
  const {
    setGameId, setMode, setPlayerColor, setVsAI,
    setTrollPersonality, setDifficulty, applyState,
  } = useGameStore()

  const [selMode,        setSelMode]        = useState('classic')
  const [selPersonality, setSelPersonality] = useState('grumpy')
  const [selDifficulty,  setSelDifficulty]  = useState('intermediate')
  const [color,          setColor]          = useState('white')
  const [vsAI,           setVsAILocal]      = useState(true)
  const [loading,        setLoading]        = useState(false)
  const [error,          setError]          = useState(null)

  const startGame = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await gameAPI.newGame(selMode, selPersonality, color, selDifficulty, vsAI)
      const { game_id, state } = res.data
      setMode(selMode)
      setPlayerColor(color)
      setVsAI(vsAI)
      setTrollPersonality(selPersonality)
      setDifficulty(selDifficulty)
      applyState(state)
      setGameId(game_id)
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || 'Unknown error'
      setError(`Cannot connect to backend: ${msg}\n\nRun: uvicorn main:app --port 8000  (no --reload)`)
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="main-menu">
      <motion.div className="menu-title-block"
        initial={{ opacity: 0, y: -30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        <div className="menu-rune-row">⚗ ♟ ☠ ♟ ⚗</div>
        <h1 className="menu-title">Mystic Troll Chess</h1>
        <p className="menu-subtitle">Where strategy meets chaos, and trolls have opinions.</p>
      </motion.div>

      <div className="menu-columns">
        {/* Mode */}
        <motion.section className="menu-section"
          initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 }}>
          <h2 className="section-title">⚔ Game Mode</h2>
          <div className="mode-grid">
            {MODES.map(m => (
              <button key={m.id}
                className={`mode-card ${selMode === m.id ? 'selected' : ''}`}
                onClick={() => setSelMode(m.id)}>
                <span className="mode-icon">{m.icon}</span>
                <span className="mode-name">{m.name}</span>
                <span className="mode-desc">{m.desc}</span>
              </button>
            ))}
          </div>
        </motion.section>

        <div className="menu-right-col">
          {/* Difficulty */}
          <motion.section className="menu-section"
            initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }}>
            <h2 className="section-title">🎯 AI Difficulty</h2>
            <div className="difficulty-grid">
              {DIFFICULTIES.map(d => (
                <button key={d.id}
                  className={`difficulty-card ${selDifficulty === d.id ? 'selected' : ''}`}
                  onClick={() => setSelDifficulty(d.id)}
                  style={{ '--diff-color': d.color }}>
                  <div className="diff-top">
                    <span className="diff-icon">{d.icon}</span>
                    <span className="diff-name">{d.name}</span>
                    <span className="diff-elo">{d.elo}</span>
                  </div>
                  <span className="diff-desc">{d.desc}</span>
                  {selDifficulty === d.id && <span className="diff-check">✓</span>}
                </button>
              ))}
            </div>
          </motion.section>

          {/* Personality */}
          <motion.section className="menu-section"
            initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 }}>
            <h2 className="section-title">🧌 Troll Personality</h2>
            <div className="personality-grid">
              {PERSONALITIES.map(p => (
                <button key={p.id}
                  className={`personality-card ${selPersonality === p.id ? 'selected' : ''}`}
                  onClick={() => setSelPersonality(p.id)}>
                  <span className="personality-icon">{p.icon}</span>
                  <span className="personality-name">{p.name}</span>
                  <span className="personality-desc">{p.desc}</span>
                </button>
              ))}
            </div>
          </motion.section>
        </div>
      </div>

      {/* Options */}
      <motion.div className="menu-options"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }}>
        <div className="option-group">
          <label className="option-label">Play as</label>
          <div className="color-toggle">
            <button className={`toggle-btn ${color === 'white' ? 'active' : ''}`} onClick={() => setColor('white')}>♙ White</button>
            <button className={`toggle-btn ${color === 'black' ? 'active' : ''}`} onClick={() => setColor('black')}>♟ Black</button>
          </div>
        </div>
        <div className="option-group">
          <label className="option-label">Opponent</label>
          <div className="color-toggle">
            <button className={`toggle-btn ${vsAI ? 'active' : ''}`}  onClick={() => setVsAILocal(true)}>🤖 vs AI</button>
            <button className={`toggle-btn ${!vsAI ? 'active' : ''}`} onClick={() => setVsAILocal(false)}>🧑 vs Human</button>
          </div>
        </div>
      </motion.div>

      {error && (
        <motion.div className="menu-error" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <pre>{error}</pre>
        </motion.div>
      )}

      <motion.button className="start-btn" onClick={startGame} disabled={loading}
        whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}>
        {loading ? '⚗ Summoning the board...' : '⚔ Enter the Arena'}
      </motion.button>

      {/* Startup tip */}
      <motion.div className="startup-tip"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}>
        <span className="tip-note"> (CHESS)</span>
      </motion.div>
    </div>
  )
}
