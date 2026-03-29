import React, { useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useGameStore } from '../../store/gameStore.js'

const EVENT_ICONS = {
  mine_triggered: '💥',
  trap_triggered: '🕸️',
  slippery_triggered: '🧊',
  unfreeze: '🔥',
  ability: '✨',
  reveal: '🔍',
  lich_transform: '💀',
  double_move: '⚡',
  warning: '⚠️',
  error: '❌',
  blessed: '🌟',
}

export default function EventLog() {
  const { eventLog } = useGameStore()
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [eventLog])

  return (
    <div className="event-log">
      <div className="event-log-title">⚔ Event Log</div>
      <div className="event-log-scroll">
        <AnimatePresence initial={false}>
          {eventLog.map((event) => (
            <motion.div
              key={event.id}
              className={`event-item event-${event.type}`}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              <span className="event-icon">{EVENT_ICONS[event.type] || '•'}</span>
              <span className="event-message">{event.message || JSON.stringify(event)}</span>
            </motion.div>
          ))}
        </AnimatePresence>
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
