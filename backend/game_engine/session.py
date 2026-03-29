import logging
from typing import Dict, Optional
from game_engine.state import GameState, GameMode, MoveRecord
from game_engine.engine import ChessEngine
from effects_engine.effects import EffectsEngine
from troll_engine.troll import TrollEngine

logger = logging.getLogger(__name__)


class GameSession:
    def __init__(self, chess_engine: ChessEngine, effects_engine: EffectsEngine, troll_engine: TrollEngine):
        self.chess      = chess_engine
        self.effects    = effects_engine
        self.troll      = troll_engine
        self.state      = GameState()
        self.difficulty = "intermediate"

    def initialize(
        self,
        mode: GameMode,
        troll_personality: str = "grumpy",
        difficulty: str = "intermediate",
        vs_ai: bool = True,
        player_color: str = "white",
    ) -> dict:
        existing_id     = self.state.game_id
        self.state      = GameState(mode=mode)
        self.state.game_id = existing_id
        self.state.vs_ai = vs_ai
        self.state.player_color = player_color
        self.difficulty = difficulty
        self.troll.set_personality(troll_personality)

        if mode == GameMode.MYSTIC_CHAOS:
            self.effects.seed_board(self.state, num_mines=4, num_traps=3, num_slippery=5)
        elif mode == GameMode.TROLL_MODE:
            self.effects.seed_board(self.state, num_mines=2, num_traps=2, num_slippery=3)
        elif mode == GameMode.FOG_OF_WAR:
            self.state.fog_of_war = True
        elif mode == GameMode.BOSS_MODE:
            self.state.lich_king.active = True

        # Record starting FEN for replay
        self.state.fen_history = []
        return self.state.to_dict()

    async def make_move(self, move_uci: str, player_color: str) -> dict:
        state   = self.state
        from_sq = move_uci[:2]

        # Frozen piece check
        if from_sq in state.frozen_pieces:
            return {
                "success": False,
                "error":   f"That piece is frozen for {state.frozen_pieces[from_sq]} more turn(s)!",
                "state":   state.to_dict(),
                "dialogue": self.troll.get_dialogue("frozen"),
            }

        # Validate
        valid, err = self.chess.validate_move(state.fen, move_uci)
        if not valid:
            return {
                "success": False, "error": err,
                "state": state.to_dict(),
                "dialogue": self.troll.get_dialogue("illegal"),
            }

        # Snapshot FEN before move (for analysis replay)
        fen_before = state.fen

        # Apply move
        result         = self.chess.apply_move(state.fen, move_uci)
        old_eval       = state.last_eval_cp
        effect_events  = self.effects.process_move(state, move_uci, result)

        state.fen = result["fen"]
        state.move_history.append(move_uci)
        state.fen_history.append(result["fen"])   # snapshot after move
        state.turn        = "black" if state.turn == "white" else "white"
        state.move_number += 1

        if result["captured_piece"]:
            state.mana.gain(player_color)

        # Evaluate new position
        eval_result      = await self.chess.evaluate(state.fen)
        state.last_eval_cp = eval_result.score_cp

        # ── Move classification (stored for analysis) ──
        if player_color == "white":
            cp_loss = old_eval - eval_result.score_cp
        else:
            cp_loss = eval_result.score_cp - old_eval

        from analysis_engine.analyzer import classify_move
        classification = classify_move(cp_loss)

        state.eval_history.append(MoveRecord(
            move_uci       = move_uci,
            color          = player_color,
            eval_before    = old_eval,
            eval_after     = eval_result.score_cp,
            classification = classification,
            best_move      = eval_result.best_move,
            fen_before     = fen_before,
        ))

        # Audience + Lich King
        self._update_audience(state, old_eval, eval_result.score_cp, player_color)
        lich_events = []
        if state.lich_king.active:
            lich_events = self._process_lich_king(state)

        # Troll dialogue
        dialogue = self.troll.get_contextual_dialogue({
            "captured":     result["captured_piece"],
            "is_check":     result["is_check"],
            "is_checkmate": result["is_checkmate"],
            "effect_events": effect_events,
            "eval_delta":   eval_result.score_cp - old_eval,
            "classification": classification,
        })

        # Game over
        if result["is_checkmate"]:
            state.game_over = True
            state.winner    = player_color
        elif result["is_stalemate"] or result["is_draw"]:
            state.game_over = True
            state.winner    = "draw"

        return {
            "success":        True,
            "state":          state.to_dict(),
            "captured_piece": result.get("captured_piece"),
            "is_check":       result.get("is_check", False),
            "is_checkmate":   result.get("is_checkmate", False),
            "effect_events":  effect_events,
            "lich_events":    lich_events,
            "dialogue":       dialogue,
            "classification": classification,
            "eval": {
                "score_cp": eval_result.score_cp,
                "mate_in":  eval_result.mate_in,
                "best_move": eval_result.best_move,
            },
            "audience": state.audience.__dict__,
        }

    async def get_ai_move(self) -> str:
        return await self.chess.get_ai_move(self.state.fen, self.difficulty)

    def use_ability(self, ability: str, color: str, target_square=None) -> dict:
        state = self.state
        costs = {"scan": 3, "bless": 5}
        cost  = costs.get(ability, 99)
        if not state.mana.spend(color, cost):
            return {"success": False, "error": f"Not enough mana (need {cost})"}
        if ability == "scan":
            revealed = self.effects.reveal_near(state, target_square)
            return {"success": True, "revealed": revealed}
        if ability == "bless":
            state.effects[f"blessed_{color}"] = None
            return {"success": True, "message": "Your next move is blessed!"}
        return {"success": False, "error": "Unknown ability"}

    def _update_audience(self, state, old_cp, new_cp, player_color):
        delta = new_cp - old_cp
        if player_color == "black": delta = -delta
        if delta > 150:
            state.audience.mood = min(1.0, state.audience.mood + 0.15)
            state.audience.last_reaction = "cheering"
        elif delta > 50:
            state.audience.mood = min(1.0, state.audience.mood + 0.05)
            state.audience.last_reaction = "applause"
        elif delta < -150:
            state.audience.mood = max(0.0, state.audience.mood - 0.15)
            state.audience.last_reaction = "booing"
        elif delta < -50:
            state.audience.mood = max(0.0, state.audience.mood - 0.05)
            state.audience.last_reaction = "groaning"
        else:
            state.audience.last_reaction = "watching"

    def _process_lich_king(self, state) -> list:
        events = []
        lich   = state.lich_king
        lich.double_move_cooldown = max(0, lich.double_move_cooldown - 1)
        if state.move_number % 5 == 0:
            old = lich.current_form
            lich.current_form = "lich" if lich.current_form == "king" else "king"
            events.append({"type": "lich_transform", "from": old, "to": lich.current_form,
                           "message": f"The Lich King transforms to {lich.current_form.upper()} form!"})
        if state.move_number % 5 == 0 and lich.double_move_cooldown == 0:
            lich.double_move_cooldown = 5
            events.append({"type": "double_move", "message": "The Lich King moves TWICE this turn!"})
        return events


class SessionManager:
    def __init__(self):
        self.sessions: Dict[str, GameSession] = {}

    def create(self, chess_engine, effects_engine, troll_engine) -> GameSession:
        return GameSession(chess_engine, effects_engine, troll_engine)

    def register(self, session: GameSession):
        self.sessions[session.state.game_id] = session
        logger.info(f"Session registered: {session.state.game_id} (total: {len(self.sessions)})")

    def get(self, game_id: str) -> Optional[GameSession]:
        return self.sessions.get(game_id)

    def remove(self, game_id: str):
        self.sessions.pop(game_id, None)
