import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useGameStore } from '../../store/gameStore.js'
import { analysisAPI } from '../../services/api.js'
import AccuracyGraph from './AccuracyGraph.jsx'
import MoveList from './MoveList.jsx'
import StockfishGuide from './StockfishGuide.jsx'

const BADGE_COLORS = {
  brilliant: '#1baca6',
  great: '#5c8bb0',
  best: '#96bc4b',
  good: '#96bc4b',
  inaccuracy: '#f0c15f',
  mistake: '#e58f2a',
  blunder: '#c93030',
}

function AccuracyRing({ pct, label, color }) {
  const r = 36
  const circ = 2 * Math.PI * r
  const dash = (pct / 100) * circ

  return (
    <div className="accuracy-ring-wrap">
      <svg width="90" height="90" viewBox="0 0 90 90">
        <circle cx="45" cy="45" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="7" />
        <circle
          cx="45"
          cy="45"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeDasharray={`${dash} ${circ - dash}`}
          strokeDashoffset={circ / 4}
          strokeLinecap="round"
        />
        <text x="45" y="49" textAnchor="middle" fill={color} fontSize="14" fontWeight="bold">
          {pct}%
        </text>
      </svg>
      <div className="accuracy-ring-label">{label}</div>
    </div>
  )
}

function CountBadge({ label, count, color }) {
  if (!count) return null
  return (
    <span className="count-badge" style={{ background: `${color}22`, borderColor: color, color }}>
      {label} x{count}
    </span>
  )
}

function SideBreakdown({ title, counts }) {
  return (
    <div className="analysis-side-breakdown">
      <div className="analysis-side-title">{title}</div>
      <div className="move-counts">
        {Object.entries(counts || {}).map(([cls, count]) => (
          <CountBadge key={`${title}-${cls}`} label={cls} count={count} color={BADGE_COLORS[cls] || '#888'} />
        ))}
      </div>
    </div>
  )
}

export default function AnalysisPanel() {
  const {
    gameId,
    analysisData,
    showAnalysis,
    analysisLoading,
    setAnalysis,
    setAnalysisLoading,
    setShowAnalysis,
    setReplayIndex,
    replayIndex,
  } = useGameStore()

  const [downloading, setDownloading] = useState(false)
  const [analysisError, setAnalysisError] = useState('')

  const runAnalysis = async () => {
    if (!gameId || analysisLoading) return
    setAnalysisLoading(true)
    setAnalysisError('')

    try {
      const res = await analysisAPI.analyze(gameId, 12)
      setAnalysis(res.data)
    } catch (err) {
      console.error('Analysis failed:', err)
      const detail = err.response?.data?.detail
      const net =
        err.code === 'ERR_NETWORK' || err.message === 'Network Error'
          ? 'Cannot reach the server. Is the backend running on port 8000?'
          : null
      setAnalysisError(detail || net || err.message || 'Analysis failed.')
    } finally {
      setAnalysisLoading(false)
    }
  }

  const downloadPGN = async (format) => {
    if (!gameId || downloading) return
    setDownloading(true)

    try {
      const text = await analysisAPI.exportPGN(gameId, 'White', 'Black', format)
      const blob = new Blob([text], { type: 'text/plain' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `mystic_troll_chess.${format}`
      link.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error('Download failed:', err)
    } finally {
      setDownloading(false)
    }
  }

  if (!gameId) return null

  return (
    <div className="analysis-panel">
      <div className="analysis-header">
        <button className="analysis-btn primary" onClick={runAnalysis} disabled={analysisLoading}>
          {analysisLoading ? 'Analyzing...' : analysisData ? 'Refresh Analysis' : 'Analyze Game'}
        </button>
        {analysisData && (
          <button className="analysis-btn" onClick={() => setShowAnalysis(!showAnalysis)}>
            {showAnalysis ? 'Hide Report' : 'Show Report'}
          </button>
        )}
        <button className="analysis-btn" onClick={() => downloadPGN('pgn')} disabled={downloading}>
          Download PGN
        </button>
        <button className="analysis-btn" onClick={() => downloadPGN('text')} disabled={downloading}>
          Download Text
        </button>
      </div>

      {analysisError && <div className="analysis-error">{analysisError}</div>}

      <AnimatePresence>
        {showAnalysis && analysisData && (
          <motion.div
            className="analysis-body"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            <div className={`analysis-engine-card ${analysisData.stockfish_used ? 'engine-live' : 'engine-fallback'}`}>
              <div className="analysis-engine-title">
                {analysisData.stockfish_used ? 'Deep analysis enabled' : 'Basic analysis mode'}
              </div>
              <div className="analysis-engine-copy">{analysisData.engine_message}</div>
              {analysisData.stockfish_path && (
                <div className="analysis-engine-meta">
                  Path: <code>{analysisData.stockfish_path}</code>
                </div>
              )}
            </div>

            {!analysisData.stockfish_used && (
              <StockfishGuide
                engineMessage={analysisData.engine_message}
                stockfishPath={analysisData.stockfish_path}
                stockfishSource={analysisData.stockfish_source}
              />
            )}

            <div className="accuracy-rings">
              <AccuracyRing pct={analysisData.white_accuracy} label="White" color="#e8d5b0" />
              <div className="accuracy-vs">vs</div>
              <AccuracyRing pct={analysisData.black_accuracy} label="Black" color="#8b5c2a" />
            </div>

            <div className="analysis-breakdowns">
              <SideBreakdown title="White Breakdown" counts={analysisData.white_counts} />
              <SideBreakdown title="Black Breakdown" counts={analysisData.black_counts} />
            </div>

            <AccuracyGraph evalHistory={analysisData.eval_history || []} moves={analysisData.moves || []} />

            <MoveList
              moves={analysisData.moves || []}
              onSelectMove={(idx) => setReplayIndex(idx)}
              selectedIdx={replayIndex}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
