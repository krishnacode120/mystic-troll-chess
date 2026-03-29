from fastapi import APIRouter
from pydantic import BaseModel
from troll_engine.troll import TrollEngine, PERSONALITIES

router = APIRouter()
troll_engine = TrollEngine()


class DialogueRequest(BaseModel):
    personality: str = "grumpy"
    context: str = "idle"
    situation: str = ""
    fen: str = ""
    use_claude: bool = False


@router.get("/personalities")
async def list_personalities():
    return {
        key: {
            "name": val["name"],
            "traits": val["traits"],
            "speech_style": val["speech_style"],
        }
        for key, val in PERSONALITIES.items()
    }


@router.post("/dialogue")
async def get_dialogue(req: DialogueRequest):
    troll_engine.set_personality(req.personality)

    if req.use_claude and req.situation:
        dialogue = await troll_engine.get_claude_dialogue(req.situation, req.fen)
    else:
        dialogue = troll_engine.get_dialogue(req.context)

    return dialogue
