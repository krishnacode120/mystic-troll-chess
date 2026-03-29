"""
Post-game analysis engine.
Works with or without Stockfish and gracefully degrades to material eval.
"""

import logging
import math
from dataclasses import dataclass
from typing import List, Optional

import chess
import chess.engine

from config import resolve_stockfish

logger = logging.getLogger(__name__)

THRESHOLDS = {
    "brilliant": -50,
    "great": 5,
    "best": 10,
    "good": 25,
    "inaccuracy": 75,
    "mistake": 150,
}

CLASSIFICATION_COLORS = {
    "brilliant": "#1baca6",
    "great": "#5c8bb0",
    "best": "#96bc4b",
    "good": "#96bc4b",
    "inaccuracy": "#f0c15f",
    "mistake": "#e58f2a",
    "blunder": "#c93030",
}

CLASSIFICATION_ICONS = {
    "brilliant": "!!",
    "great": "!",
    "best": "BEST",
    "good": "OK",
    "inaccuracy": "?!",
    "mistake": "?",
    "blunder": "??",
}


@dataclass
class MoveAnalysis:
    move_uci: str
    move_san: str
    color: str
    eval_before: int
    eval_after: int
    cp_loss: int
    classification: str
    best_move_uci: str
    best_move_san: str
    fen_before: str


@dataclass
class GameAnalysis:
    white_accuracy: float
    black_accuracy: float
    moves: List[MoveAnalysis]
    eval_history: List[int]
    white_counts: dict
    black_counts: dict
    stockfish_used: bool
    stockfish_path: Optional[str]
    stockfish_source: str
    engine_message: str


def classify_move(cp_loss: int) -> str:
    if cp_loss <= THRESHOLDS["brilliant"]:
        return "brilliant"
    if cp_loss <= THRESHOLDS["great"]:
        return "great"
    if cp_loss <= THRESHOLDS["best"]:
        return "best"
    if cp_loss <= THRESHOLDS["good"]:
        return "good"
    if cp_loss <= THRESHOLDS["inaccuracy"]:
        return "inaccuracy"
    if cp_loss <= THRESHOLDS["mistake"]:
        return "mistake"
    return "blunder"


def cp_to_accuracy(avg_cp_loss: float) -> float:
    if avg_cp_loss <= 0:
        return 100.0
    accuracy = 103.1668 * math.exp(-0.04354 * avg_cp_loss) - 3.1668
    return round(max(0.0, min(100.0, accuracy)), 1)


def _material_eval(board: chess.Board) -> int:
    vals = {
        chess.PAWN: 100,
        chess.KNIGHT: 320,
        chess.BISHOP: 330,
        chess.ROOK: 500,
        chess.QUEEN: 900,
        chess.KING: 0,
    }

    score = 0
    for piece_type, value in vals.items():
        score += len(board.pieces(piece_type, chess.WHITE)) * value
        score -= len(board.pieces(piece_type, chess.BLACK)) * value
    return score


def _evaluate(board: chess.Board, engine, depth: int, use_stockfish: bool) -> int:
    if use_stockfish and engine:
        try:
            result = engine.analyse(board, chess.engine.Limit(depth=depth))
            score = result["score"].white()

            if score.is_mate():
                return 100000 if score.mate() > 0 else -100000

            return score.score() or 0
        except Exception as exc:
            logger.warning("Analysis eval failed, falling back to material eval: %s", exc)

    return _material_eval(board)


async def analyze_game(
    move_history: List[str],
    fen_history: List[str],
    initial_fen: str = chess.STARTING_FEN,
    depth: int = 12,
) -> GameAnalysis:
    resolution = resolve_stockfish()

    if not move_history:
        return GameAnalysis(
            white_accuracy=100.0,
            black_accuracy=100.0,
            moves=[],
            eval_history=[0],
            white_counts={},
            black_counts={},
            stockfish_used=False,
            stockfish_path=resolution.path,
            stockfish_source=resolution.source,
            engine_message=resolution.message,
        )

    engine = None
    stockfish_used = False
    engine_message = resolution.message

    try:
        if resolution.path:
            engine = chess.engine.SimpleEngine.popen_uci(resolution.path)
            stockfish_used = True
            engine_message = f"Deep analysis powered by Stockfish from {resolution.source.replace('_', ' ')}."
            logger.info("Analysis engine loaded from %s", resolution.path)
    except Exception as exc:
        engine_message = f"Stockfish was found but could not be started ({exc}). Using basic analysis instead."
        logger.warning("Stockfish analysis startup failed: %s", exc)
        engine = None
        stockfish_used = False

    analyzed_moves = []
    eval_history = []
    white_losses = []
    black_losses = []
    white_counts = {name: 0 for name in CLASSIFICATION_ICONS}
    black_counts = {name: 0 for name in CLASSIFICATION_ICONS}
    fens = [initial_fen] + fen_history

    for index, move_uci in enumerate(move_history):
        fen_before = fens[index]
        fen_after = fens[index + 1]

        board_before = chess.Board(fen_before)
        board_after = chess.Board(fen_after)
        color = "white" if board_before.turn == chess.WHITE else "black"

        eval_before = _evaluate(board_before, engine, depth, stockfish_used)
        eval_after = _evaluate(board_after, engine, depth, stockfish_used)
        eval_history.append(eval_after)

        best_move_uci = ""
        best_move_san = ""
        if stockfish_used and engine:
            try:
                result = engine.play(board_before, chess.engine.Limit(depth=depth))
                best_move_uci = result.move.uci()
                best_move_san = board_before.san(result.move)
            except Exception as exc:
                logger.warning("Best-move lookup failed: %s", exc)

        cp_loss = eval_before - eval_after if color == "white" else eval_after - eval_before
        classification = classify_move(cp_loss)

        try:
            move_san = board_before.san(chess.Move.from_uci(move_uci))
        except Exception:
            move_san = move_uci

        analyzed_moves.append(
            MoveAnalysis(
                move_uci=move_uci,
                move_san=move_san,
                color=color,
                eval_before=eval_before,
                eval_after=eval_after,
                cp_loss=max(0, cp_loss),
                classification=classification,
                best_move_uci=best_move_uci,
                best_move_san=best_move_san,
                fen_before=fen_before,
            )
        )

        if color == "white":
            white_losses.append(max(0, cp_loss))
            white_counts[classification] += 1
        else:
            black_losses.append(max(0, cp_loss))
            black_counts[classification] += 1

    white_accuracy = cp_to_accuracy(sum(white_losses) / max(len(white_losses), 1))
    black_accuracy = cp_to_accuracy(sum(black_losses) / max(len(black_losses), 1))

    if engine:
        try:
            engine.quit()
        except Exception:
            pass

    return GameAnalysis(
        white_accuracy=white_accuracy,
        black_accuracy=black_accuracy,
        moves=analyzed_moves,
        eval_history=eval_history,
        white_counts=white_counts,
        black_counts=black_counts,
        stockfish_used=stockfish_used,
        stockfish_path=resolution.path,
        stockfish_source=resolution.source,
        engine_message=engine_message,
    )
