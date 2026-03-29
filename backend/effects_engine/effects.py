import random
import chess
from typing import List, Optional
from game_engine.state import GameState, SquareEffect, EffectType

MINE_SQUARES = []
ALL_SQUARES = [chess.square_name(sq) for sq in chess.SQUARES]

class EffectsEngine:
    def seed_board(self, state: GameState, num_mines=4, num_traps=3, num_slippery=5):
        """Randomly place effects on the board, avoiding starting piece squares."""
        occupied = {
            chess.square_name(sq)
            for sq in chess.SQUARES
            if chess.Board(state.fen).piece_at(sq)
        }
        available = [sq for sq in ALL_SQUARES if sq not in occupied]
        random.shuffle(available)

        idx = 0
        for _ in range(num_mines):
            if idx < len(available):
                state.effects[available[idx]] = SquareEffect(EffectType.MINE, "neutral")
                idx += 1

        for _ in range(num_traps):
            if idx < len(available):
                state.effects[available[idx]] = SquareEffect(EffectType.TRAP, "neutral", turns_remaining=2)
                idx += 1

        for _ in range(num_slippery):
            if idx < len(available):
                state.effects[available[idx]] = SquareEffect(EffectType.SLIPPERY, "neutral")
                idx += 1

    def process_move(self, state: GameState, move_uci: str, chess_result: dict) -> List[dict]:
        """Process effects when a piece lands on or passes through a square."""
        events = []
        to_sq = move_uci[2:4]
        from_sq = move_uci[:2]

        # Check if player has bless active
        player_color = state.turn
        blessed_key = f"blessed_{player_color}"
        if blessed_key in state.effects:
            del state.effects[blessed_key]
            events.append({"type": "blessed", "square": to_sq, "message": "The blessing protected your piece!"})
            return events

        effect = state.effects.get(to_sq)
        if not effect:
            return events

        if effect.effect_type == EffectType.MINE:
            # Both pieces destroyed
            events.append({
                "type": "mine_triggered",
                "square": to_sq,
                "message": f"💥 BOOM! The mine on {to_sq} destroys both pieces!",
                "destroyed_mover": True,
                "destroyed_occupant": bool(chess_result.get("captured_piece")),
            })
            # Remove the moving piece from FEN
            state.fen = self._remove_piece_from_fen(state.fen, to_sq)
            del state.effects[to_sq]

        elif effect.effect_type == EffectType.TRAP:
            # Freeze the piece for 2 turns
            events.append({
                "type": "trap_triggered",
                "square": to_sq,
                "message": f"🕸️ Trap sprung! Piece on {to_sq} is frozen for 2 turns!",
            })
            state.frozen_pieces[to_sq] = 2
            del state.effects[to_sq]

        elif effect.effect_type == EffectType.SLIPPERY:
            # Piece slides to a random adjacent square
            slide_to = self._get_slide_square(to_sq, state.fen)
            if slide_to:
                events.append({
                    "type": "slippery_triggered",
                    "from": to_sq,
                    "to": slide_to,
                    "message": f"🧊 Slippery tile! Piece slides from {to_sq} to {slide_to}!",
                })
                state.fen = self._slide_piece(state.fen, to_sq, slide_to)

        # Decay frozen pieces
        to_remove = []
        for sq, turns in state.frozen_pieces.items():
            state.frozen_pieces[sq] = turns - 1
            if state.frozen_pieces[sq] <= 0:
                to_remove.append(sq)
        for sq in to_remove:
            del state.frozen_pieces[sq]
            events.append({"type": "unfreeze", "square": sq, "message": f"Piece on {sq} thaws out!"})

        # Randomly spawn new effects in chaos mode (small chance)
        if random.random() < 0.08:
            self._spawn_random_effect(state)

        return events

    def reveal_near(self, state: GameState, center_sq: str) -> List[dict]:
        """Scan ability: reveal effects around a square."""
        if not center_sq:
            return []
        sq = chess.parse_square(center_sq)
        revealed = []
        for rank_off in [-1, 0, 1]:
            for file_off in [-1, 0, 1]:
                r = chess.square_rank(sq) + rank_off
                f = chess.square_file(sq) + file_off
                if 0 <= r <= 7 and 0 <= f <= 7:
                    target = chess.square_name(chess.square(f, r))
                    if target in state.effects:
                        revealed.append({
                            "square": target,
                            "type": state.effects[target].effect_type.value,
                        })
        return revealed

    def _get_slide_square(self, square: str, fen: str) -> Optional[str]:
        """Get a random empty adjacent square for slippery tile."""
        board = chess.Board(fen)
        sq = chess.parse_square(square)
        candidates = []
        for rank_off in [-1, 0, 1]:
            for file_off in [-1, 0, 1]:
                if rank_off == 0 and file_off == 0:
                    continue
                r = chess.square_rank(sq) + rank_off
                f = chess.square_file(sq) + file_off
                if 0 <= r <= 7 and 0 <= f <= 7:
                    target = chess.square(f, r)
                    if not board.piece_at(target):
                        candidates.append(chess.square_name(target))
        return random.choice(candidates) if candidates else None

    def _remove_piece_from_fen(self, fen: str, square: str) -> str:
        """Remove a piece from FEN string."""
        board = chess.Board(fen)
        sq = chess.parse_square(square)
        board.remove_piece_at(sq)
        return board.fen()

    def _slide_piece(self, fen: str, from_sq: str, to_sq: str) -> str:
        """Move a piece to a new square in FEN."""
        board = chess.Board(fen)
        f = chess.parse_square(from_sq)
        t = chess.parse_square(to_sq)
        piece = board.piece_at(f)
        if piece:
            board.remove_piece_at(f)
            board.set_piece_at(t, piece)
        return board.fen()

    def _spawn_random_effect(self, state: GameState):
        """Randomly add a new effect to the board."""
        board = chess.Board(state.fen)
        empties = [
            chess.square_name(sq) for sq in chess.SQUARES
            if not board.piece_at(sq) and chess.square_name(sq) not in state.effects
        ]
        if empties:
            sq = random.choice(empties)
            effect_type = random.choice([EffectType.MINE, EffectType.TRAP, EffectType.SLIPPERY])
            state.effects[sq] = SquareEffect(effect_type, "neutral")
