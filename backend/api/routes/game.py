from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from typing import Optional, Literal
from game_engine.state import GameMode
from dependencies import session_manager, effects_engine, troll_engine

router = APIRouter()
DifficultyLevel = Literal["beginner", "intermediate", "advanced"]


class NewGameRequest(BaseModel):
    mode:             GameMode       = GameMode.CLASSIC
    troll_personality: str           = "grumpy"
    player_color:     str            = "white"
    difficulty:       DifficultyLevel = "intermediate"
    vs_ai:            bool           = True


class MoveRequest(BaseModel):
    game_id:      str
    move_uci:     str
    player_color: str


class AbilityRequest(BaseModel):
    game_id:       str
    ability:       str
    color:         str
    target_square: Optional[str] = None


class AIRequest(BaseModel):
    game_id: str


@router.post("/new")
async def new_game(req: NewGameRequest, request: Request):
    engine  = request.app.state.engine
    session = session_manager.create(engine, effects_engine, troll_engine)
    state   = session.initialize(
        req.mode,
        req.troll_personality,
        req.difficulty,
        req.vs_ai,
        req.player_color,
    )
    session_manager.register(session)
    return {"game_id": state["game_id"], "state": state}


@router.post("/move")
async def make_move(req: MoveRequest):
    session = session_manager.get(req.game_id)
    if not session:
        raise HTTPException(
            status_code=404,
            detail="Game session expired. Start a new game. (Tip: run backend WITHOUT --reload)"
        )
    return await session.make_move(req.move_uci, req.player_color)


@router.post("/ai-move")
async def ai_move(req: AIRequest):
    session = session_manager.get(req.game_id)
    if not session:
        raise HTTPException(status_code=404, detail="Game not found")
    move = await session.get_ai_move()
    return {"move": move, "difficulty": session.difficulty}


@router.post("/ability")
async def use_ability(req: AbilityRequest):
    session = session_manager.get(req.game_id)
    if not session:
        raise HTTPException(status_code=404, detail="Game not found")
    return session.use_ability(req.ability, req.color, req.target_square)


@router.get("/difficulties")
async def get_difficulties():
    from game_engine.engine import DIFFICULTY_PRESETS
    return {k: {"label": v["label"], "elo": v["elo"]} for k, v in DIFFICULTY_PRESETS.items()}


@router.get("/{game_id}/state")
async def get_state(game_id: str):
    session = session_manager.get(game_id)
    if not session:
        raise HTTPException(status_code=404, detail="Game not found")
    return {"state": session.state.to_dict()}


@router.delete("/{game_id}")
async def end_game(game_id: str):
    session_manager.remove(game_id)
    return {"message": "Game ended"}
