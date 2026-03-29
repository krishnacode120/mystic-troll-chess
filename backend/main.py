from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import uvicorn

from api.routes import game, websocket, troll
from analysis_engine.routes import router as analysis_router
from game_engine.engine import ChessEngine
import dependencies


@asynccontextmanager
async def lifespan(app: FastAPI):
    engine = ChessEngine()
    await engine.initialize()
    dependencies.session_manager._chess_engine = engine
    app.state.engine = engine
    yield
    engine.cleanup()


app = FastAPI(
    title="Mystic Troll Chess API",
    description="Medieval chaos chess with trolls, magic, and Stockfish",
    version="5.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(game.router,      prefix="/api/game",     tags=["game"])
app.include_router(troll.router,     prefix="/api/troll",    tags=["troll"])
app.include_router(websocket.router, prefix="/ws",           tags=["websocket"])
app.include_router(analysis_router,  prefix="/api/analysis", tags=["analysis"])


@app.get("/health")
async def health():
    engine = app.state.engine
    return {
        "status": "alive",
        "version": "5.0.0",
        "stockfish_ready": engine.use_stockfish,
        "stockfish_source": engine.stockfish_source,
        "stockfish_message": engine.stockfish_message,
    }


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000)
