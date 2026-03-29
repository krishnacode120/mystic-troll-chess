import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const PIECES = [
  { key: 'q', label: '♛', name: 'Queen' },
  { key: 'r', label: '♜', name: 'Rook' },
  { key: 'b', label: '♝', name: 'Bishop' },
  { key: 'n', label: '♞', name: 'Knight' },
]

export default function PromotionDialog({ color, onSelect, onCancel }) {
  const isWhite = color === 'white'

  // Flip piece unicode for white
  const pieces = PIECES.map(p => ({
    ...p,
    label: isWhite
      ? { q: '♛', r: '♜', b: '♝', n: '♞' }[p.key]  // keep dark for contrast
      : { q: '♛', r: '♜', b: '♝', n: '♞' }[p.key],
  }))

  const whiteMap = { q: '♕', r: '♖', b: '♗', n: '♘' }
  const blackMap = { q: '♛', r: '♜', b: '♝', n: '♞' }
  const map = isWhite ? whiteMap : blackMap

  return (
    <AnimatePresence>
      <motion.div
        className="promotion-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onCancel}
      >
        <motion.div
          className="promotion-dialog"
          initial={{ scale: 0.8, y: -20 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.8, y: -20 }}
          onClick={e => e.stopPropagation()}
        >
          <div className="promotion-title">Promote Pawn</div>
          <div className="promotion-pieces">
            {PIECES.map(p => (
              <button
                key={p.key}
                className={`promotion-piece promotion-${isWhite ? 'w' : 'b'}`}
                onClick={() => onSelect(p.key)}
                title={p.name}
              >
                <span className="promo-icon">{map[p.key]}</span>
                <span className="promo-name">{p.name}</span>
              </button>
            ))}
          </div>
          <button className="promotion-cancel" onClick={onCancel}>Cancel</button>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
