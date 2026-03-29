import React, { useRef, useEffect } from 'react'

const COLORS = {
  white: '#e8d5b0',
  black: '#5a3e28',
  positive: '#4ade80',
  negative: '#f87171',
  zero: '#888',
  grid: 'rgba(255,255,255,0.07)',
}

export default function AccuracyGraph({ evalHistory = [], moves = [] }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !evalHistory.length) return
    const ctx = canvas.getContext('2d')
    const W = canvas.width  = canvas.offsetWidth
    const H = canvas.height = canvas.offsetHeight

    ctx.clearRect(0, 0, W, H)

    // Clamp evals for display
    const MAX_CP = 1000
    const vals   = [0, ...evalHistory].map(v => Math.max(-MAX_CP, Math.min(MAX_CP, v)))
    const N      = vals.length

    // Background
    ctx.fillStyle = '#0d0a1a'
    ctx.fillRect(0, 0, W, H)

    // Centre line
    const midY = H / 2
    ctx.strokeStyle = COLORS.grid
    ctx.lineWidth   = 1
    ctx.setLineDash([4, 4])
    ctx.beginPath(); ctx.moveTo(0, midY); ctx.lineTo(W, midY); ctx.stroke()
    ctx.setLineDash([])

    // Grid lines ±500cp
    ;[250, 500, -250, -500].forEach(cp => {
      const y = midY - (cp / MAX_CP) * midY
      ctx.strokeStyle = COLORS.grid
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke()
    })

    // Eval fill
    const toX = (i) => (i / (N - 1)) * W
    const toY = (v) => midY - (v / MAX_CP) * midY

    // White advantage fill (above midline)
    ctx.beginPath()
    ctx.moveTo(0, midY)
    for (let i = 0; i < N; i++) {
      const y = Math.min(toY(vals[i]), midY)
      ctx.lineTo(toX(i), y)
    }
    ctx.lineTo(W, midY)
    ctx.closePath()
    ctx.fillStyle = 'rgba(232,213,176,0.35)'
    ctx.fill()

    // Black advantage fill (below midline)
    ctx.beginPath()
    ctx.moveTo(0, midY)
    for (let i = 0; i < N; i++) {
      const y = Math.max(toY(vals[i]), midY)
      ctx.lineTo(toX(i), y)
    }
    ctx.lineTo(W, midY)
    ctx.closePath()
    ctx.fillStyle = 'rgba(90,62,40,0.5)'
    ctx.fill()

    // Eval line
    ctx.strokeStyle = '#c9a227'
    ctx.lineWidth   = 2
    ctx.beginPath()
    for (let i = 0; i < N; i++) {
      i === 0 ? ctx.moveTo(toX(i), toY(vals[i])) : ctx.lineTo(toX(i), toY(vals[i]))
    }
    ctx.stroke()

    // Move dots (blunders/mistakes)
    moves.forEach((m, i) => {
      const x = toX(i + 1)
      const y = toY(vals[i + 1] ?? 0)
      if (m.classification === 'blunder' || m.classification === 'mistake') {
        ctx.beginPath()
        ctx.arc(x, y, 4, 0, Math.PI * 2)
        ctx.fillStyle = m.classification === 'blunder' ? '#c93030' : '#e58f2a'
        ctx.fill()
      }
    })

    // Labels
    ctx.fillStyle = 'rgba(255,255,255,0.4)'
    ctx.font      = '10px system-ui'
    ctx.fillText('White advantage', 6, 14)
    ctx.fillText('Black advantage', 6, H - 4)

  }, [evalHistory, moves])

  if (!evalHistory.length) return null

  return (
    <div className="accuracy-graph-wrap">
      <div className="graph-title">📈 Evaluation Graph</div>
      <canvas ref={canvasRef} className="accuracy-graph-canvas" />
      <div className="graph-labels">
        <span>Move 1</span>
        <span>Move {evalHistory.length}</span>
      </div>
    </div>
  )
}
