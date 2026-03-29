import React, { useState } from 'react'
import MainMenu from './components/Layout/MainMenu.jsx'
import GameScreen from './components/Layout/GameScreen.jsx'
import { useGameStore } from './store/gameStore.js'

export default function App() {
  const { gameId } = useGameStore()

  return (
    <div className="app-root">
      {!gameId ? <MainMenu /> : <GameScreen />}
    </div>
  )
}
