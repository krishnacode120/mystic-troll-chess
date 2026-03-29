# ♟ Mystic Troll Chess — v5

> *Medieval chaos chess with talking pieces, board effects, and Chess.com-style analysis.*

---

## ⚡ Quick Start (Windows — no 404 bugs)

```powershell
# Backend — NO --reload (causes session wipe on Windows)
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --port 8000        # ← correct

# Frontend (separate terminal)
cd frontend
npm install
npm run dev
# Open http://localhost:5173
```

---

## What's new in v5

| Feature | Details |
|---|---|
| **PvP same-device** | Both players share one keyboard — turns switch automatically |
| **Victory detection** | Checkmate/stalemate/draw all detected and shown correctly |
| **AI think delay** | Beginner 2.5s, Intermediate 1.2s, Advanced 0.3s |
| **Speech bubbles** | Cartoon dialogue with tail, personality color, 3-6s minimum visibility |
| **Post-game analysis** | Chess.com-style accuracy %, eval graph, move classification |
| **PGN download** | Export as `.pgn` or `.txt` after any game |
| **Stone board** | SVG fractal noise textures, magic glow aura, breathing animation |
| **Piece animation** | Floating/breathing idle motion on all pieces |
| **Animated AI thinking** | Bouncing dots with "Troll is scheming..." |
| **Draw winner = "draw"** | `winner` field now uses `"draw"` for stalemate/draw correctly |

---

## Post-Game Analysis

After each game the **🔬 Analyze Game** button appears in the result screen.

### With Stockfish (deep analysis)
Install Stockfish for Chess.com-level move classification:

```
Windows: https://stockfishchess.org/download/
  → unzip the folder (official builds use names like stockfish-windows-x86-64-avx2.exe)
  → either:
     • copy that .exe into Mystic Troll Chess/backend/  (any stockfish*.exe is auto-detected), or
     • create backend/.env from backend/.env.example and set e.g.
       STOCKFISH_PATH=C:\path\to\folder
       (full path to the folder works — the app picks the best stockfish*.exe inside), or
       STOCKFISH_PATH=C:\path\to\stockfish-windows-x86-64-avx2.exe

Linux/WSL: sudo apt install stockfish   # then optional: STOCKFISH_PATH=/usr/games/stockfish
macOS:     brew install stockfish
```

Verify: open `http://localhost:8000/health` — `stockfish_ready` should be `true`.

### Without Stockfish (fallback)
Uses material-count evaluation. Still classifies moves and shows the eval graph, but less accurate.

### Move Classifications
| Symbol | Name | CP Loss |
|---|---|---|
| !! | Brilliant | < 0 (found better than engine) |
| ! | Great | ≤ 5 |
| ✓ | Best | ≤ 10 |
| ○ | Good | ≤ 25 |
| ?! | Inaccuracy | ≤ 75 |
| ? | Mistake | ≤ 150 |
| ?? | Blunder | > 150 |

Accuracy formula matches Chess.com: `103.17 × e^(-0.04354 × avg_cp_loss) - 3.17`

---

## Architecture

```
backend/
  analysis_engine/
    analyzer.py       Move classification, accuracy %, eval graph data
    pgn_export.py     PGN + text notation export
    routes.py         GET /api/analysis/{id}/analyze
                      POST /api/analysis/pgn
  game_engine/
    state.py          + MoveRecord, eval_history, fen_history
    session.py        + classifies each move inline
  api/routes/game.py  + vs_ai field in NewGameRequest

frontend/src/
  components/Analysis/
    AnalysisPanel.jsx  Main analysis UI (accuracy rings, graph, move list)
    AccuracyGraph.jsx  Canvas eval graph
    MoveList.jsx       Paired move list with classification badges
    GameSummary.jsx    Post-game overlay (replaces GameOverModal)
    StockfishGuide.jsx Collapsible install instructions
  components/Board2D/
    Board2D.jsx        + PvP logic, AI delays, stone board
  components/UI/
    TrollDialogue.jsx  Full speech bubble redesign
  services/api.js      + analysisAPI.analyze(), analysisAPI.exportPGN()
  store/gameStore.js   + analysisData, fenHistory, currentTurn
```

---

## API Reference

| Method | Path | Description |
|---|---|---|
| POST | `/api/game/new` | `{mode, troll_personality, player_color, difficulty, vs_ai}` |
| POST | `/api/game/move` | `{game_id, move_uci, player_color}` |
| POST | `/api/game/ai-move` | `{game_id}` |
| GET  | `/api/analysis/{id}/analyze?depth=12` | Full game analysis |
| POST | `/api/analysis/pgn` | `{game_id, white_player, black_player, format}` |
| GET  | `/api/game/difficulties` | List difficulty presets |

