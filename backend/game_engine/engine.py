import asyncio
import logging
import random
from dataclasses import dataclass
from typing import Optional, Tuple

import chess
import chess.engine

from config import resolve_stockfish

logger = logging.getLogger(__name__)

# ELO-based difficulty presets
DIFFICULTY_PRESETS = {
    "beginner": {
        "label": "Beginner",
        "elo": 800,
        "stockfish_skill": 3,
        "depth": 2,
        "random_pct": 0.45,
        "time_limit": 0.05,
    },
    "intermediate": {
        "label": "Intermediate",
        "elo": 1500,
        "stockfish_skill": 12,
        "depth": 6,
        "random_pct": 0.08,
        "time_limit": 0.3,
    },
    "advanced": {
        "label": "Advanced",
        "elo": 2000,
        "stockfish_skill": 20,
        "depth": 16,
        "random_pct": 0.0,
        "time_limit": 1.5,
    },
}


@dataclass
class EvalResult:
    score_cp: int
    mate_in: Optional[int]
    best_move: str
    depth: int


class ChessEngine:
    def __init__(self):
        self.stockfish_path: Optional[str] = None
        self.stockfish_source = "missing"
        self.stockfish_message = ""
        self.engine: Optional[chess.engine.SimpleEngine] = None
        self.use_stockfish = False

    async def initialize(self):
        resolution = resolve_stockfish()
        self.stockfish_path = resolution.path
        self.stockfish_source = resolution.source
        self.stockfish_message = resolution.message

        try:
            if not self.stockfish_path:
                raise FileNotFoundError(resolution.message)

            _, engine = await chess.engine.popen_uci(self.stockfish_path)
            self.engine = engine
            self.use_stockfish = True
            logger.info("Stockfish engine loaded from %s", self.stockfish_path)
        except Exception as exc:
            logger.warning("Stockfish unavailable (%s), using python-chess fallback", exc)
            self.use_stockfish = False
            detail = f" ({exc})" if resolution.path else ""
            self.stockfish_message = (
                f"{resolution.message}{detail} Falling back to built-in evaluation."
            )

    def cleanup(self):
        if self.engine:
            try:
                self.engine.quit()
            except Exception:
                pass

    def validate_move(self, fen: str, move_uci: str) -> Tuple[bool, str]:
        try:
            board = chess.Board(fen)
            move = chess.Move.from_uci(move_uci)
            if move in board.legal_moves:
                return True, ""
            return False, "Illegal move"
        except Exception as exc:
            return False, str(exc)

    def apply_move(self, fen: str, move_uci: str) -> dict:
        board = chess.Board(fen)
        move = chess.Move.from_uci(move_uci)

        captured_piece = None
        if board.is_capture(move):
            sq = move.to_square
            if board.is_en_passant(move):
                sq = chess.square(
                    chess.square_file(move.to_square),
                    chess.square_rank(move.from_square),
                )
            piece = board.piece_at(sq)
            captured_piece = piece.symbol() if piece else None

        board.push(move)
        return {
            "fen": board.fen(),
            "captured_piece": captured_piece,
            "is_check": board.is_check(),
            "is_checkmate": board.is_checkmate(),
            "is_stalemate": board.is_stalemate(),
            "is_draw": board.is_game_over() and not board.is_checkmate(),
            "legal_moves": [m.uci() for m in board.legal_moves],
        }

    async def evaluate(self, fen: str, depth: int = 15) -> EvalResult:
        board = chess.Board(fen)
        if self.use_stockfish and self.engine:
            return await self._sf_eval(board, depth)
        return self._material_eval(board)

    async def _sf_eval(self, board: chess.Board, depth: int) -> EvalResult:
        try:
            loop = asyncio.get_running_loop()
            result = await loop.run_in_executor(
                None,
                lambda: self.engine.analyse(board, chess.engine.Limit(depth=depth)),
            )
            score = result["score"].white()
            best_move = result.get("pv", [None])[0]
            if score.is_mate():
                return EvalResult(
                    100000 if score.mate() > 0 else -100000,
                    score.mate(),
                    best_move.uci() if best_move else "",
                    depth,
                )
            return EvalResult(score.score() or 0, None, best_move.uci() if best_move else "", depth)
        except Exception as exc:
            logger.error("Stockfish eval error: %s", exc)
            return self._material_eval(board)

    def _material_eval(self, board: chess.Board) -> EvalResult:
        vals = {
            chess.PAWN: 100,
            chess.KNIGHT: 320,
            chess.BISHOP: 330,
            chess.ROOK: 500,
            chess.QUEEN: 900,
            chess.KING: 0,
        }
        score = sum(
            len(board.pieces(piece_type, chess.WHITE)) * value
            - len(board.pieces(piece_type, chess.BLACK)) * value
            for piece_type, value in vals.items()
        )
        legal = list(board.legal_moves)
        return EvalResult(score, None, legal[0].uci() if legal else "", 1)

    async def get_ai_move(self, fen: str, difficulty: str = "intermediate") -> str:
        cfg = DIFFICULTY_PRESETS.get(difficulty, DIFFICULTY_PRESETS["intermediate"])
        board = chess.Board(fen)
        legal = list(board.legal_moves)
        if not legal:
            return ""

        if random.random() < cfg["random_pct"]:
            return random.choice(legal).uci()

        if self.use_stockfish and self.engine:
            return await self._sf_move(board, cfg)
        return self._fallback_move(board, cfg)

    async def _sf_move(self, board: chess.Board, cfg: dict) -> str:
        try:
            options = {}
            if cfg["elo"] <= 1200:
                options = {"UCI_LimitStrength": True, "UCI_Elo": cfg["elo"]}

            limit = chess.engine.Limit(time=cfg["time_limit"], depth=cfg["depth"])
            if options:
                self.engine.configure(options)

            loop = asyncio.get_running_loop()
            result = await loop.run_in_executor(
                None,
                lambda: self.engine.play(board, limit),
            )
            if options:
                self.engine.configure({"UCI_LimitStrength": False})

            return result.move.uci()
        except Exception as exc:
            logger.error("Stockfish AI move error: %s", exc)
            return self._fallback_move(board, cfg)

    def _fallback_move(self, board: chess.Board, cfg: dict) -> str:
        legal = list(board.legal_moves)
        depth = min(cfg["depth"], 3)

        if depth <= 1:
            sample = random.sample(legal, min(5, len(legal)))
            return random.choice(sample).uci()

        best_move = None
        best_score = float("-inf") if board.turn == chess.WHITE else float("inf")
        is_white = board.turn == chess.WHITE

        for move in legal:
            board.push(move)
            score = self._minimax(board, depth - 1, float("-inf"), float("inf"), not is_white)
            board.pop()
            if is_white and score > best_score:
                best_score = score
                best_move = move
            elif not is_white and score < best_score:
                best_score = score
                best_move = move

        return best_move.uci() if best_move else random.choice(legal).uci()

    def _minimax(self, board: chess.Board, depth: int, alpha: float, beta: float, maximizing: bool) -> float:
        if depth == 0 or board.is_game_over():
            return self._material_eval(board).score_cp

        legal = list(board.legal_moves)
        if maximizing:
            value = float("-inf")
            for move in legal:
                board.push(move)
                value = max(value, self._minimax(board, depth - 1, alpha, beta, False))
                board.pop()
                alpha = max(alpha, value)
                if beta <= alpha:
                    break
            return value

        value = float("inf")
        for move in legal:
            board.push(move)
            value = min(value, self._minimax(board, depth - 1, alpha, beta, True))
            board.pop()
            beta = min(beta, value)
            if beta <= alpha:
                break
        return value
