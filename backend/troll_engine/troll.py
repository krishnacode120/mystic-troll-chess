import json
import os
import random
import httpx
import logging
from typing import Optional, Dict, List

logger = logging.getLogger(__name__)

ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", "")
CLAUDE_API_URL = "https://api.anthropic.com/v1/messages"

PERSONALITIES = {
    "grumpy": {
        "name": "Grumgor the Disgruntled",
        "traits": ["sarcastic", "easily annoyed", "secretly jealous"],
        "speech_style": "gruff, short sentences, occasional medieval insults",
    },
    "wise": {
        "name": "Sagewhisker the Ancient",
        "traits": ["philosophical", "cryptic", "condescending"],
        "speech_style": "riddles and proverbs, overly long sentences",
    },
    "cheerful": {
        "name": "Bumpkin the Merry",
        "traits": ["overly positive", "oblivious to danger", "enthusiastic"],
        "speech_style": "exclamation marks, rhymes, childlike wonder",
    },
    "cowardly": {
        "name": "Flinch the Timid",
        "traits": ["terrified of everything", "apologetic", "runs from conflict"],
        "speech_style": "whispering, trailing off, self-deprecating",
    },
    "boastful": {
        "name": "Brago the Magnificent",
        "traits": ["narcissistic", "claims credit for everything", "dramatic"],
        "speech_style": "third person self-reference, grand proclamations",
    },
}

class TrollEngine:
    def __init__(self):
        self.personality_key = "grumpy"
        self.personality = PERSONALITIES["grumpy"]
        self.dialogues: Dict[str, List[str]] = {}
        self._load_dialogues()

    def _load_dialogues(self):
        data_path = os.path.join(os.path.dirname(__file__), "../data/dialogues.json")
        try:
            with open(data_path, "r") as f:
                self.dialogues = json.load(f)
        except Exception as e:
            logger.warning(f"Dialogue file not found, using fallbacks: {e}")
            self.dialogues = self._default_dialogues()

    def _default_dialogues(self) -> Dict[str, List[str]]:
        return {
            "grumpy": {
                "blunder": [
                    "Bah! Even a blind goblin plays better than you!",
                    "That move... was certainly a move.",
                    "Did you mean to do that? Of course you didn't.",
                    "My grandmother plays chess. She's been dead 40 years. Still better.",
                    "Congratulations, you found the worst possible move.",
                ],
                "good_move": [
                    "...Fine. That wasn't awful.",
                    "I suppose even a broken clock is right twice a day.",
                    "Don't get smug. It won't last.",
                    "Lucky. Pure luck. Don't read into it.",
                    "Hmph. A competent move. I'm as surprised as you are.",
                ],
                "capture": [
                    "Another piece falls. Hardly impressive.",
                    "You think capturing matters? Cute.",
                    "The board grows emptier. Like your strategy.",
                    "Oh, you took a piece. Want a medal?",
                    "That capture was the only good idea you've had all game.",
                ],
                "idle": [
                    "Are you going to move or just stare at it?",
                    "Some of us have swamps to get back to.",
                    "Tick tock. The moss grows faster than you play.",
                    "I've watched glaciers move quicker. And they're more interesting.",
                    "My patience is not infinite. My annoyance, however, is.",
                ],
                "check": [
                    "Check. In case you weren't paying attention.",
                    "Your king looks nervous. Good.",
                    "Check! The beginning of the end.",
                    "Feel that? That's your doom, arriving.",
                    "Check. Or as I call it: a preview of checkmate.",
                ],
                "illegal": [
                    "That's not a legal move. Did you even read the rules?",
                    "Absolutely not. Try again. Slowly.",
                    "That piece doesn't go there. Were you dropped as a child?",
                    "No. Just... no.",
                    "Illegal move detected. Brain function: questionable.",
                ],
                "frozen": [
                    "Ha! That piece is frozen solid!",
                    "Ice magic! Your poor piece can't budge.",
                    "Trapped. Like your playing style.",
                    "Cold enough for you? Maybe think around it.",
                    "That piece isn't going anywhere. Neither is your game.",
                ],
            },
            "wise": {
                "blunder": [
                    "The river that flows backwards finds only confusion.",
                    "In the tapestry of chess, you have woven... abstract art.",
                    "As the elder oak told the sapling: not like that.",
                    "Observe. Reflect. Perhaps next time, improve.",
                    "The stones have seen this mistake before. They weep.",
                ],
                "good_move": [
                    "The stars align when wisdom guides the hand.",
                    "You have seen the hidden path. I am... unsurprised.",
                    "A worthy move. The ancient masters nod approvingly.",
                    "Balance is restored. For now.",
                    "The student begins to understand. Perhaps.",
                ],
                "capture": [
                    "Each piece taken is a lesson in impermanence.",
                    "The board changes. As all things must.",
                    "You have captured material. Whether this is wisdom... time will tell.",
                    "Another falls into the void. As we all must eventually.",
                    "Taking is easy. It is the aftermath that reveals character.",
                ],
                "idle": [
                    "Patience is virtue, but indecision is merely waiting dressed up.",
                    "The candle burns while you contemplate.",
                    "A decision unmade is a decision in itself.",
                    "The cosmos does not pause for your thinking.",
                    "In silence you seek wisdom. Yet the board demands action.",
                ],
                "check": [
                    "The king trembles before fate's needle.",
                    "Check. The harbinger arrives.",
                    "Your monarch faces the precipice.",
                    "Check. The thread of danger draws tight.",
                    "The storm touches the castle walls.",
                ],
                "illegal": [
                    "This path is closed to you. Seek another.",
                    "The laws of chess, like the laws of nature, are immovable.",
                    "An invalid move reveals an incomplete understanding.",
                    "That way lies madness. And also an illegal move.",
                    "The rules exist for reason. Bend them you cannot.",
                ],
                "frozen": [
                    "The cold seizes what the mind could not protect.",
                    "Ice is a patient master.",
                    "Your piece is held by winter's grasp.",
                    "Stillness was forced upon that which sought motion.",
                    "The trap knows no mercy, only patience.",
                ],
            },
        }

    def set_personality(self, personality_key: str):
        if personality_key in PERSONALITIES:
            self.personality_key = personality_key
            self.personality = PERSONALITIES[personality_key]

    def get_dialogue(self, context: str) -> dict:
        """Get a random dialogue for the given context."""
        personality_dialogues = self.dialogues.get(
            self.personality_key,
            self.dialogues.get("grumpy", {})
        )
        lines = personality_dialogues.get(context, ["..."])
        return {
            "text": random.choice(lines),
            "personality": self.personality["name"],
            "source": "hardcoded",
        }

    def get_contextual_dialogue(self, context: dict) -> dict:
        """Choose dialogue based on game context."""
        is_check = context.get("is_check")
        is_checkmate = context.get("is_checkmate")
        captured = context.get("captured_piece")
        eval_delta = context.get("eval_delta", 0)
        effects = context.get("effect_events", [])

        # Prioritize dramatic moments
        if is_checkmate:
            return self.get_dialogue("checkmate") if "checkmate" in self._get_personality_dialogues() else self.get_dialogue("good_move")
        if is_check:
            return self.get_dialogue("check")
        if any(e.get("type") == "mine_triggered" for e in effects):
            return self.get_dialogue("capture")
        if any(e.get("type") == "trap_triggered" for e in effects):
            return self.get_dialogue("frozen")
        if captured:
            return self.get_dialogue("capture")
        if eval_delta > 150:
            return self.get_dialogue("good_move")
        if eval_delta < -150:
            return self.get_dialogue("blunder")

        # Idle comment occasionally
        if random.random() < 0.3:
            return self.get_dialogue("idle")

        return {"text": "", "personality": self.personality["name"], "source": "silence"}

    def _get_personality_dialogues(self) -> dict:
        return self.dialogues.get(self.personality_key, {})

    async def get_claude_dialogue(self, situation: str, board_fen: str) -> dict:
        """Use Claude API for special/dramatic moments."""
        if not ANTHROPIC_API_KEY:
            return self.get_dialogue("good_move")

        personality = self.personality
        prompt = f"""You are {personality['name']}, a medieval troll chess commentator.
Personality traits: {', '.join(personality['traits'])}
Speech style: {personality['speech_style']}

The current chess situation: {situation}
Board FEN: {board_fen}

Respond with ONE short, in-character comment (1-2 sentences max). Stay in character. Be funny and dramatic."""

        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                response = await client.post(
                    CLAUDE_API_URL,
                    headers={
                        "x-api-key": ANTHROPIC_API_KEY,
                        "anthropic-version": "2023-06-01",
                        "content-type": "application/json",
                    },
                    json={
                        "model": "claude-sonnet-4-20250514",
                        "max_tokens": 100,
                        "messages": [{"role": "user", "content": prompt}],
                    }
                )
                data = response.json()
                text = data["content"][0]["text"].strip()
                return {
                    "text": text,
                    "personality": personality["name"],
                    "source": "claude",
                }
        except Exception as e:
            logger.error(f"Claude API call failed: {e}")
            return self.get_dialogue("good_move")
