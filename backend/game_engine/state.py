from dataclasses import dataclass, field
from typing import Optional, Dict, List, Any
from enum import Enum
import uuid
import time

class GameMode(str, Enum):
    CLASSIC      = "classic"
    MYSTIC_CHAOS = "mystic_chaos"
    TROLL_MODE   = "troll_mode"
    FOG_OF_WAR   = "fog_of_war"
    BOSS_MODE    = "boss_mode"

class EffectType(str, Enum):
    MINE      = "mine"
    TRAP      = "trap"
    SLIPPERY  = "slippery"
    BLESSED   = "blessed"
    FROZEN    = "frozen"

@dataclass
class SquareEffect:
    effect_type: EffectType
    owner: str
    turns_remaining: Optional[int] = None
    triggered: bool = False

@dataclass
class ManaState:
    white: int = 0
    black: int = 0
    max_mana: int = 10

    def gain(self, color: str, amount: int = 2):
        if color == "white":
            self.white = min(self.white + amount, self.max_mana)
        else:
            self.black = min(self.black + amount, self.max_mana)

    def spend(self, color: str, amount: int) -> bool:
        if color == "white" and self.white >= amount:
            self.white -= amount; return True
        if color == "black" and self.black >= amount:
            self.black -= amount; return True
        return False

@dataclass
class LichKingState:
    active: bool = False
    transform_turn: int = 0
    double_move_cooldown: int = 0
    current_form: str = "king"

@dataclass
class AudienceState:
    mood: float = 0.5
    spirits: int = 12
    last_reaction: str = "watching"

@dataclass
class MoveRecord:
    """One entry in the game's eval history — used for post-game analysis."""
    move_uci: str
    color: str           # "white" | "black"
    eval_before: int     # centipawns before the move (white perspective)
    eval_after: int      # centipawns after the move
    classification: str  # brilliant | great | best | good | inaccuracy | mistake | blunder
    best_move: str       # engine's preferred move
    fen_before: str      # position BEFORE the move (for replay)

@dataclass
class GameState:
    game_id:      str  = field(default_factory=lambda: str(uuid.uuid4()))
    fen:          str  = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
    mode:         GameMode    = GameMode.CLASSIC
    vs_ai:        bool = True
    player_color: str  = "white"
    turn:         str  = "white"
    move_number:  int  = 1
    effects:      Dict[str, SquareEffect] = field(default_factory=dict)
    mana:         ManaState   = field(default_factory=ManaState)
    lich_king:    LichKingState = field(default_factory=LichKingState)
    audience:     AudienceState = field(default_factory=AudienceState)
    frozen_pieces: Dict[str, int] = field(default_factory=dict)
    fog_of_war:   bool = False
    last_eval_cp: int  = 0
    move_history: List[str]       = field(default_factory=list)
    eval_history: List[MoveRecord] = field(default_factory=list)  # NEW: for analysis
    fen_history:  List[str]       = field(default_factory=list)   # NEW: for replay
    created_at:   float = field(default_factory=time.time)
    game_over:    bool  = False
    winner:       Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        return {
            "game_id":      self.game_id,
            "fen":          self.fen,
            "mode":         self.mode.value,
            "vs_ai":        self.vs_ai,
            "player_color": self.player_color,
            "turn":         self.turn,
            "move_number":  self.move_number,
            "effects": {
                sq: {"type": eff.effect_type.value, "owner": eff.owner, "turns_remaining": eff.turns_remaining}
                for sq, eff in self.effects.items()
            },
            "mana":        {"white": self.mana.white, "black": self.mana.black, "max": self.mana.max_mana},
            "lich_king":   {"active": self.lich_king.active, "form": self.lich_king.current_form,
                            "double_move_cooldown": self.lich_king.double_move_cooldown},
            "audience":    {"mood": self.audience.mood, "spirits": self.audience.spirits,
                            "last_reaction": self.audience.last_reaction},
            "frozen_pieces": self.frozen_pieces,
            "fog_of_war":   self.fog_of_war,
            "last_eval_cp": self.last_eval_cp,
            "move_history": self.move_history,
            "fen_history":  self.fen_history,
            "game_over":    self.game_over,
            "winner":       self.winner,
            "total_moves":  len(self.move_history),
        }
