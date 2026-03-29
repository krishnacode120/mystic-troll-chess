import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { useGameStore } from '../../store/gameStore.js'
import { useChess } from '../../hooks/useChess.js'

const ABILITIES = [
  {
    id: 'scan',
    name: 'Scan',
    cost: 3,
    icon: '🔍',
    description: 'Reveal traps nearby',
    needsTarget: true,
  },
  {
    id: 'bless',
    name: 'Bless',
    cost: 5,
    icon: '✨',
    description: 'Next move ignores effects',
    needsTarget: false,
  },
]

export default function ManaBar({ color }) {
  const { mana } = useGameStore()
  const { useAbility } = useChess()
  const [awaitingTarget, setAwaitingTarget] = useState(null)

  const current = mana[color] ?? 0
  const max = mana.max ?? 10

  const handleAbility = async (ability) => {
    if (ability.needsTarget) {
      setAwaitingTarget(ability.id)
      // TODO: integrate click-target flow with board
      setTimeout(() => setAwaitingTarget(null), 5000)
    } else {
      await useAbility(ability.id)
    }
  }

  return (
    <div className="mana-bar-container">
      <div className="mana-label">
        <span className="mana-icon">💧</span>
        <span>Mana — {color.charAt(0).toUpperCase() + color.slice(1)}</span>
        <span className="mana-value">{current}/{max}</span>
      </div>

      {/* Mana pip bar */}
      <div className="mana-pips">
        {Array.from({ length: max }).map((_, i) => (
          <motion.div
            key={i}
            className={`mana-pip ${i < current ? 'filled' : ''}`}
            animate={i < current ? { scale: [1, 1.15, 1] } : {}}
            transition={{ duration: 0.3, delay: i * 0.04 }}
          />
        ))}
      </div>

      {/* Ability buttons */}
      <div className="ability-buttons">
        {ABILITIES.map((ab) => {
          const canAfford = current >= ab.cost
          const isAwaiting = awaitingTarget === ab.id
          return (
            <button
              key={ab.id}
              className={`ability-btn ${canAfford ? 'available' : 'locked'} ${isAwaiting ? 'awaiting' : ''}`}
              onClick={() => canAfford && handleAbility(ab)}
              disabled={!canAfford}
              title={ab.description}
            >
              <span className="ability-icon">{ab.icon}</span>
              <span className="ability-name">{ab.name}</span>
              <span className="ability-cost">{ab.cost}💧</span>
            </button>
          )
        })}
      </div>

      {awaitingTarget && (
        <div className="awaiting-target-hint">
          Click a square to target your ability...
        </div>
      )}
    </div>
  )
}
