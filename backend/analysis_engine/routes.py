"""Analysis API routes."""
from fastapi import APIRouter, HTTPException
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel
from typing import Optional
from dependencies import session_manager
from analysis_engine.analyzer import analyze_game, CLASSIFICATION_COLORS, CLASSIFICATION_ICONS
from analysis_engine.pgn_export import generate_pgn, generate_text_notation

router = APIRouter()


@router.get("/{game_id}/analyze")
async def analyze(game_id: str, depth: int = 12):
    session = session_manager.get(game_id)
    if not session:
        raise HTTPException(status_code=404, detail="Game not found")

    state = session.state
    result = await analyze_game(
        move_history=state.move_history,
        fen_history=state.fen_history,
        depth=min(depth, 15),
    )

    return {
        "white_accuracy": result.white_accuracy,
        "black_accuracy": result.black_accuracy,
        "stockfish_used": result.stockfish_used,
        "stockfish_path": result.stockfish_path,
        "stockfish_source": result.stockfish_source,
        "engine_message": result.engine_message,
        "eval_history":   result.eval_history,
        "white_counts":   result.white_counts,
        "black_counts":   result.black_counts,
        "moves": [
            {
                "move_uci":       m.move_uci,
                "move_san":       m.move_san,
                "color":          m.color,
                "eval_before":    m.eval_before,
                "eval_after":     m.eval_after,
                "cp_loss":        m.cp_loss,
                "classification": m.classification,
                "icon":           CLASSIFICATION_ICONS.get(m.classification, ""),
                "badge_color":    CLASSIFICATION_COLORS.get(m.classification, "#888"),
                "best_move_uci":  m.best_move_uci,
                "best_move_san":  m.best_move_san,
                "fen_before":     m.fen_before,
            }
            for m in result.moves
        ],
    }


class PGNRequest(BaseModel):
    game_id:      str
    white_player: str = "White"
    black_player: str = "Black"
    format:       str = "pgn"   # "pgn" | "text"


@router.post("/pgn")
async def export_pgn(req: PGNRequest):
    session = session_manager.get(req.game_id)
    if not session:
        raise HTTPException(status_code=404, detail="Game not found")

    state = session.state

    if req.format == "text":
        content = generate_text_notation(state.move_history)
        filename = f"mystic_troll_chess_{state.game_id[:8]}.txt"
    else:
        content = generate_pgn(
            move_history=state.move_history,
            white_player=req.white_player,
            black_player=req.black_player,
            game_mode=state.mode.value,
            winner=state.winner,
        )
        filename = f"mystic_troll_chess_{state.game_id[:8]}.pgn"

    return PlainTextResponse(
        content=content,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )
