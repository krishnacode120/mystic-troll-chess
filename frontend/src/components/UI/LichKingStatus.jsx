import React from 'react'
import { motion } from 'framer-motion'
import { useGameStore } from '../../store/gameStore.js'

export default function LichKingStatus() {
  const { lichKing } = useGameStore()
  if (!lichKing?.active) return null

  const isLich = lichKing.form === 'lich'

  return (
    <motion.div
      className={`lich-king-status ${isLich ? 'lich-form' : 'king-form'}`}
      animate={isLich ? {
        boxShadow: ['0 0 10px #8800ff', '0 0 25px #cc00ff', '0 0 10px #8800ff'],
      } : {}}
      transition={{ duration: 1.5, repeat: Infinity }}
    >
      <div className="lich-icon">{isLich ? '☠️' : '👑'}</div>
      <div className="lich-info">
        <div className="lich-title">Lich King</div>
        <div className="lich-form-label">
          Current form: <strong>{isLich ? 'LICH' : 'King'}</strong>
        </div>
        {lichKing.double_move_cooldown > 0 && (
          <div className="lich-cooldown">
            Double move in: {lichKing.double_move_cooldown} turns
          </div>
        )}
      </div>
    </motion.div>
  )
}
