"""
Shared singleton instances used across all route modules.
This ensures session_manager, effects_engine and troll_engine
are the same objects whether accessed via REST or WebSocket.
"""
from game_engine.session import SessionManager
from effects_engine.effects import EffectsEngine
from troll_engine.troll import TrollEngine

session_manager = SessionManager()
effects_engine = EffectsEngine()
troll_engine = TrollEngine()
