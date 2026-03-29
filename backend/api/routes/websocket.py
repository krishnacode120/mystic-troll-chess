from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from dependencies import session_manager
import json
import logging

router = APIRouter()
logger = logging.getLogger(__name__)

connected_clients: dict = {}


@router.websocket("/game/{game_id}")
async def game_websocket(websocket: WebSocket, game_id: str):
    await websocket.accept()
    connected_clients[game_id] = websocket
    logger.info(f"WebSocket connected: {game_id}")

    try:
        while True:
            raw = await websocket.receive_text()
            data = json.loads(raw)
            msg_type = data.get("type")

            session = session_manager.get(game_id)
            if not session:
                await websocket.send_json({"type": "error", "message": "Game not found"})
                break

            if msg_type == "move":
                result = await session.make_move(data["move"], data["color"])
                await websocket.send_json({"type": "move_result", **result})

                # If AI needs to respond
                if result["success"] and not result["state"]["game_over"]:
                    if data.get("vs_ai"):
                        ai_move = await session.get_ai_move(data.get("skill_level", 8))
                        if ai_move:
                            ai_result = await session.make_move(ai_move, "black")
                            await websocket.send_json({"type": "ai_move", "move": ai_move, **ai_result})

            elif msg_type == "ping":
                await websocket.send_json({"type": "pong"})

            elif msg_type == "state":
                await websocket.send_json({
                    "type": "state",
                    "state": session.state.to_dict()
                })

    except WebSocketDisconnect:
        logger.info(f"WebSocket disconnected: {game_id}")
    except Exception as e:
        logger.error(f"WebSocket error {game_id}: {e}")
    finally:
        connected_clients.pop(game_id, None)
