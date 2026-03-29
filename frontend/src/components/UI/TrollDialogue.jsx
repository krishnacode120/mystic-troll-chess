import React, { useEffect, useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useGameStore } from '../../store/gameStore.js'

const PERSONALITY_META = {
  grumgor:     { avatar: '😤', color: '#c93030' },
  sagewhisker: { avatar: '🧙', color: '#7c3aed' },
  bumpkin:     { avatar: '😄', color: '#16a34a' },
  flinch:      { avatar: '😰', color: '#0369a1' },
  brago:       { avatar: '🎭', color: '#c9a227' },
}

const CLASSIFICATION_REACTIONS = {
  brilliant:  '✨ Brilliant!',
  great:      '👍 Great move!',
  best:       '✓ Best move!',
  inaccuracy: '⚠ Inaccuracy',
  mistake:    '? Mistake',
  blunder:    '?? Blunder!',
}

function getPersonalityKey(name = '') {
  const lower = name.toLowerCase()
  for (const key of Object.keys(PERSONALITY_META)) {
    if (lower.includes(key)) return key
  }
  return 'grumgor'
}

export default function TrollDialogue() {
  const { currentDialogue, clearDialogue } = useGameStore()
  const [visible, setVisible] = useState(false)
  const timerRef = useRef(null)

  useEffect(() => {
    if (!currentDialogue?.text) return

    setVisible(true)
    if (timerRef.current) clearTimeout(timerRef.current)

    // Minimum 3.5s visibility — proportional to text length
    const textLen  = currentDialogue.text.length
    const duration = Math.max(3500, Math.min(6000, textLen * 55))

    timerRef.current = setTimeout(() => {
      setVisible(false)
      setTimeout(clearDialogue, 500)
    }, duration)

    return () => clearTimeout(timerRef.current)
  }, [currentDialogue])

  const pKey  = getPersonalityKey(currentDialogue?.personality || '')
  const meta  = PERSONALITY_META[pKey] || PERSONALITY_META.grumgor
  const isAI  = currentDialogue?.source === 'claude'

  return (
    <AnimatePresence>
      {visible && currentDialogue?.text && (
        <motion.div
          className="speech-bubble-wrapper"
          initial={{ opacity: 0, y: 30, scale: 0.88 }}
          animate={{ opacity: 1, y: 0,  scale: 1 }}
          exit={{ opacity: 0, y: -16, scale: 0.92 }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        >
          {/* Avatar */}
          <motion.div
            className="troll-avatar-bubble"
            animate={{ y: [0, -5, 0] }}
            transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
          >
            {meta.avatar}
          </motion.div>

          {/* Bubble */}
          <div className="speech-bubble" style={{ '--bubble-accent': meta.color }}>
            {/* Tail */}
            <div className="bubble-tail" />

            <div className="bubble-header">
              <span className="bubble-name">{currentDialogue.personality}</span>
              {isAI && <span className="bubble-ai-badge">✨ AI</span>}
            </div>

            <p className="bubble-text">"{currentDialogue.text}"</p>

            {currentDialogue.classification && CLASSIFICATION_REACTIONS[currentDialogue.classification] && (
              <div className="bubble-reaction">
                {CLASSIFICATION_REACTIONS[currentDialogue.classification]}
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
