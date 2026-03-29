import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
})

export const gameAPI = {
  newGame: (mode, trollPersonality, playerColor, difficulty = 'intermediate', vsAI = true) =>
    api.post('/game/new', {
      mode, troll_personality: trollPersonality,
      player_color: playerColor, difficulty, vs_ai: vsAI,
    }),

  makeMove: (gameId, moveUci, playerColor) =>
    api.post('/game/move', { game_id: gameId, move_uci: moveUci, player_color: playerColor }),

  getAIMove: (gameId) =>
    api.post('/game/ai-move', { game_id: gameId }),

  useAbility: (gameId, ability, color, targetSquare) =>
    api.post('/game/ability', { game_id: gameId, ability, color, target_square: targetSquare }),

  getState: (gameId) =>
    api.get(`/game/${gameId}/state`),

  endGame: (gameId) =>
    api.delete(`/game/${gameId}`),
}

export const analysisAPI = {
  analyze: (gameId, depth = 12) =>
    api.get(`/analysis/${gameId}/analyze`, { params: { depth } }),

  exportPGN: async (gameId, whitePlayer = 'White', blackPlayer = 'Black', format = 'pgn') => {
    const res = await api.post('/analysis/pgn', {
      game_id: gameId,
      white_player: whitePlayer,
      black_player: blackPlayer,
      format,
    }, { responseType: 'text' })
    return res.data
  },
}

export const trollAPI = {
  getPersonalities: () => api.get('/troll/personalities'),
}

export default api
