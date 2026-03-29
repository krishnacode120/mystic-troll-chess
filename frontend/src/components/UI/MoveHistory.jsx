import React from 'react'
import { useGameStore } from '../../store/gameStore.js'

export default function MoveHistory() {
  const { moveHistory } = useGameStore()

  if (!moveHistory?.length) return null

  // Pair moves into white/black columns
  const pairs = []
  for (let i = 0; i < moveHistory.length; i += 2) {
    pairs.push({
      num: Math.floor(i / 2) + 1,
      white: moveHistory[i] || '',
      black: moveHistory[i + 1] || '',
    })
  }

  return (
    <div className="move-history">
      <div className="move-history-title">📜 Moves</div>
      <div className="move-history-scroll">
        <table className="move-table">
          <thead>
            <tr>
              <th>#</th>
              <th>♙ White</th>
              <th>♟ Black</th>
            </tr>
          </thead>
          <tbody>
            {pairs.map(p => (
              <tr key={p.num}>
                <td className="move-num">{p.num}.</td>
                <td className="move-uci">{p.white}</td>
                <td className="move-uci">{p.black}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
