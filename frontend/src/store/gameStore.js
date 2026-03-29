import { create } from 'zustand'
import { gameAPI } from '../services/api.js'

export const useGameStore = create((set, get) => ({
  // Session
  gameId:          null,
  mode:            'classic',
  playerColor:     'white',   // the local player's color
  vsAI:            true,
  trollPersonality:'grumpy',
  difficulty:      'intermediate',

  // Board
  fen:          'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  effects:      {},
  frozenPieces: {},

  // Turn tracking (for PvP same-device)
  currentTurn:  'white',   // whose turn it is right now

  // Mana
  mana: { white: 0, black: 0, max: 10 },

  // Troll
  currentDialogue: null,

  // Audience
  audience: { mood: 0.5, spirits: 12, last_reaction: 'watching' },

  // Lich King
  lichKing: { active: false, form: 'king', double_move_cooldown: 0 },

  // UI
  moveHistory:  [],
  fenHistory:   [],
  gameOver:     false,
  winner:       null,
  fogOfWar:     false,
  isAIThinking: false,
  eventLog:     [],

  // Analysis
  analysisData:    null,
  showAnalysis:    false,
  replayIndex:     null,   // null = live game, number = replay position
  analysisLoading: false,

  // ── Actions ──
  setGameId:          (id) => set({ gameId: id }),
  setMode:            (m)  => set({ mode: m }),
  setPlayerColor:     (c)  => set({ playerColor: c }),
  setVsAI:            (v)  => set({ vsAI: v }),
  setTrollPersonality:(p)  => set({ trollPersonality: p }),
  setDifficulty:      (d)  => set({ difficulty: d }),
  setAIThinking:      (v)  => set({ isAIThinking: v }),

  applyState: (state) => set((s) => ({
    fen:          state.fen,
    effects:      state.effects       || {},
    frozenPieces: state.frozen_pieces || {},
    mana:         state.mana          || { white: 0, black: 0, max: 10 },
    audience:     state.audience      || { mood: 0.5, spirits: 12 },
    lichKing:     state.lich_king     || { active: false, form: 'king' },
    gameOver:     state.game_over     || false,
    winner:       state.winner        || null,
    fogOfWar:     state.fog_of_war    || false,
    currentTurn:  state.turn          || s.currentTurn,
    moveHistory:  state.move_history  || s.moveHistory,
    fenHistory:   state.fen_history   || s.fenHistory,
    vsAI:         state.vs_ai !== undefined ? state.vs_ai : s.vsAI,
    playerColor:  state.player_color != null ? state.player_color : s.playerColor,
  })),

  pushDialogue: (dialogue) => {
    if (!dialogue?.text) return
    set({ currentDialogue: dialogue })
  },
  clearDialogue: () => set({ currentDialogue: null }),

  addEvent: (event) => set((s) => ({
    eventLog: [...s.eventLog, { ...event, id: Date.now() + Math.random() }].slice(-20),
  })),

  setAnalysis:    (data)  => set({ analysisData: data, showAnalysis: true }),
  setShowAnalysis:(v)     => set({ showAnalysis: v }),
  setReplayIndex: (i)     => set({ replayIndex: i }),
  setAnalysisLoading: (v) => set({ analysisLoading: v }),

  resetGame: () => {
    const id = get().gameId
    if (id) gameAPI.endGame(id).catch(() => {})
    set({
      gameId: null, fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      effects: {}, frozenPieces: {}, mana: { white: 0, black: 0, max: 10 },
      currentDialogue: null, audience: { mood: 0.5, spirits: 12, last_reaction: 'watching' },
      lichKing: { active: false, form: 'king' }, moveHistory: [], fenHistory: [],
      gameOver: false, winner: null, eventLog: [], isAIThinking: false,
      currentTurn: 'white', analysisData: null, showAnalysis: false, replayIndex: null,
      analysisLoading: false,
    })
  },

  /** Same mode / personality / colors — new server session, fresh board. */
  rematchGame: async () => {
    const s = get()
    const { mode, trollPersonality, playerColor, difficulty, vsAI, gameId } = s
    if (gameId) {
      try {
        await gameAPI.endGame(gameId)
      } catch (_) { /* session may already be gone */ }
    }
    const res = await gameAPI.newGame(mode, trollPersonality, playerColor, difficulty, vsAI)
    const { game_id, state } = res.data
    set({
      gameId: game_id,
      analysisData: null,
      showAnalysis: false,
      replayIndex: null,
      analysisLoading: false,
      gameOver: false,
      winner: null,
      eventLog: [],
      isAIThinking: false,
      currentDialogue: null,
    })
    get().applyState(state)
  },
}))
