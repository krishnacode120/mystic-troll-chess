import React from 'react'

const ICONS = {
  brilliant: '!!', great: '!', best: '✓', good: '○',
  inaccuracy: '?!', mistake: '?', blunder: '??',
}
const COLORS = {
  brilliant: '#1baca6', great: '#5c8bb0', best: '#96bc4b', good: '#96bc4b',
  inaccuracy: '#f0c15f', mistake: '#e58f2a', blunder: '#c93030',
}

export default function MoveList({ moves = [], onSelectMove, selectedIdx }) {
  // Pair moves into white/black rows
  const pairs = []
  for (let i = 0; i < moves.length; i += 2) {
    pairs.push({ num: Math.floor(i / 2) + 1, w: moves[i], b: moves[i + 1] || null })
  }

  return (
    <div className="move-list-analysis">
      <div className="move-list-title">📋 Move Analysis</div>
      <div className="move-list-scroll">
        {pairs.map(({ num, w, b }) => (
          <div key={num} className="move-pair-row">
            <span className="move-pair-num">{num}.</span>
            <MoveCell move={w} idx={(num - 1) * 2}     selected={selectedIdx === (num - 1) * 2}     onClick={onSelectMove} />
            <MoveCell move={b} idx={(num - 1) * 2 + 1} selected={selectedIdx === (num - 1) * 2 + 1} onClick={onSelectMove} />
          </div>
        ))}
      </div>
    </div>
  )
}

function MoveCell({ move, idx, selected, onClick }) {
  if (!move) return <span className="move-cell-empty" />
  const color = COLORS[move.classification] || '#aaa'
  const icon  = ICONS[move.classification]  || ''
  return (
    <button
      className={`move-cell ${selected ? 'move-cell-selected' : ''}`}
      style={{ '--mc': color }}
      onClick={() => onClick?.(idx)}
      title={`${move.classification} — ${move.cp_loss}cp loss. Best: ${move.best_move_san || move.best_move_uci}`}
    >
      {move.move_san}
      {icon && <span className="move-icon" style={{ color }}>{icon}</span>}
    </button>
  )
}
