"""PGN export — generates standard chess PGN from game session data."""
import chess
import chess.pgn
import io
from typing import List, Optional
from datetime import datetime


def generate_pgn(
    move_history: List[str],
    white_player: str = "White",
    black_player: str = "Black",
    game_mode:    str = "Classic",
    winner:       Optional[str] = None,
    event:        str = "Mystic Troll Chess",
    initial_fen:  str = chess.STARTING_FEN,
) -> str:
    """Generate a PGN string from a list of UCI moves."""
    game = chess.pgn.Game()

    # Headers
    game.headers["Event"]  = f"{event} — {game_mode.replace('_', ' ').title()}"
    game.headers["Site"]   = "Mystic Troll Chess"
    game.headers["Date"]   = datetime.now().strftime("%Y.%m.%d")
    game.headers["White"]  = white_player
    game.headers["Black"]  = black_player

    # Result
    if winner == "white":
        game.headers["Result"] = "1-0"
    elif winner == "black":
        game.headers["Result"] = "0-1"
    elif winner == "draw":
        game.headers["Result"] = "1/2-1/2"
    else:
        game.headers["Result"] = "*"

    # Build move tree
    board = chess.Board(initial_fen)
    node  = game

    for uci in move_history:
        try:
            move = chess.Move.from_uci(uci)
            if move in board.legal_moves:
                node  = node.add_variation(move)
                board.push(move)
        except Exception:
            break

    # Serialize
    buf = io.StringIO()
    exporter = chess.pgn.FileExporter(buf)
    game.accept(exporter)
    return buf.getvalue()


def generate_text_notation(
    move_history: List[str],
    initial_fen:  str = chess.STARTING_FEN,
) -> str:
    """Generate human-readable move notation (1. e4 e5 2. Nf3 ...)"""
    board  = chess.Board(initial_fen)
    lines  = []
    pair   = []

    for i, uci in enumerate(move_history):
        try:
            move = chess.Move.from_uci(uci)
            san  = board.san(move)
            board.push(move)
            pair.append(san)
            if len(pair) == 2:
                lines.append(f"{i // 2 + 1}. {pair[0]}  {pair[1]}")
                pair = []
        except Exception:
            break

    if pair:
        lines.append(f"{len(move_history) // 2 + 1}. {pair[0]}")

    return "\n".join(lines)
