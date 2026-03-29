import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

export default function StockfishGuide({ engineMessage, stockfishPath, stockfishSource }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="sf-guide-banner">
      <button type="button" className="sf-guide-header" onClick={() => setOpen((value) => !value)}>
        <span>{engineMessage || 'Basic analysis is active right now.'}</span>
        <span className="sf-guide-toggle">{open ? 'Hide setup' : 'Show setup'}</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="sf-guide-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
          >
            {stockfishPath && (
              <p className="sf-guide-note">
                Detected path: <code>{stockfishPath}</code>
                {stockfishSource ? ` (${stockfishSource.replace('_', ' ')})` : ''}
              </p>
            )}
            <ol>
              <li>Preferred on Windows: keep <code>stockfish.exe</code> inside the backend folder, or set <code>STOCKFISH_PATH</code> in <code>backend/.env</code>.</li>
              <li>Example: <code>STOCKFISH_PATH=C:\path\to\stockfish.exe</code></li>
              <li>System installs also work if <code>stockfish</code> is available on your PATH.</li>
              <li>Restart the backend with <code>uvicorn main:app --port 8000</code>.</li>
            </ol>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
