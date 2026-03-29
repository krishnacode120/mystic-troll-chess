import React, { useMemo } from 'react'
import { motion } from 'framer-motion'
import { useGameStore } from '../../store/gameStore.js'

const REACTIONS = {
  cheering: { emoji: '🎉', label: 'Cheering!', color: '#ffd700' },
  applause: { emoji: '👏', label: 'Applause', color: '#c8a700' },
  watching: { emoji: '👁️', label: 'Watching...', color: '#8888aa' },
  groaning: { emoji: '😬', label: 'Groaning', color: '#cc7700' },
  booing: { emoji: '👎', label: 'Booing!', color: '#cc2200' },
}

export default function AudienceWidget() {
  const { audience } = useGameStore()
  const mood = audience?.mood ?? 0.5
  const spirits = audience?.spirits ?? 12
  const reaction = audience?.last_reaction ?? 'watching'

  const reactionData = REACTIONS[reaction] || REACTIONS.watching

  const spiritEmojis = useMemo(() => {
    const happy = Math.round(spirits * mood)
    const unhappy = spirits - happy
    return [
      ...Array(happy).fill('👻'),
      ...Array(unhappy).fill('💀'),
    ]
  }, [spirits, mood])

  return (
    <div className="audience-widget">
      <div className="audience-title">👁 The Audience</div>

      {/* Mood bar */}
      <div className="mood-bar-track">
        <div
          className="mood-bar-fill"
          style={{
            width: `${mood * 100}%`,
            background: `linear-gradient(90deg, #cc2200, #ffd700 ${mood * 100}%)`,
          }}
        />
      </div>
      <div className="mood-labels">
        <span>😡 Booing</span>
        <span>🎉 Cheering</span>
      </div>

      {/* Current reaction */}
      <motion.div
        className="audience-reaction"
        key={reaction}
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        style={{ color: reactionData.color }}
      >
        {reactionData.emoji} {reactionData.label}
      </motion.div>

      {/* Spirit icons */}
      <div className="spirit-icons">
        {spiritEmojis.map((emoji, i) => (
          <motion.span
            key={i}
            className="spirit-icon"
            animate={reaction === 'cheering' ? {
              y: [0, -4, 0],
              transition: { delay: i * 0.08, duration: 0.5, repeat: Infinity }
            } : {}}
          >
            {emoji}
          </motion.span>
        ))}
      </div>
    </div>
  )
}
