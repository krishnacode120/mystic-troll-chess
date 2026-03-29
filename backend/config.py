from __future__ import annotations

import os
import shutil
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional, Tuple

from dotenv import load_dotenv


BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BACKEND_DIR.parent
ENV_BACKEND = BACKEND_DIR / ".env"
ENV_PROJECT = PROJECT_DIR / ".env"

# Load both so deploys work whether .env lives in repo root or backend/ (backend wins on duplicate keys)
load_dotenv(ENV_PROJECT)
load_dotenv(ENV_BACKEND, override=True)


@dataclass
class StockfishResolution:
    path: Optional[str]
    source: str
    checked_env: Optional[str]
    exists: bool
    message: str


def _clean_env_path(raw_path: Optional[str]) -> Optional[str]:
    if not raw_path:
        return None
    return raw_path.strip().strip('"').strip("'")


def _expand_path(p: str) -> str:
    return os.path.normpath(os.path.expandvars(os.path.expanduser(p)))


def _pick_best_stockfish_exe(paths: List[str]) -> Optional[str]:
    """Official Windows zips ship many builds (avx2, sse41, …); pick a strong default."""

    if not paths:
        return None
    if len(paths) == 1:
        return paths[0]

    def score(path: str) -> Tuple[int, str]:
        name = os.path.basename(path).lower()
        # Prefer newer / wider instruction sets first (typical Stockfish naming)
        for i, token in enumerate(
            ("avx512", "vnni512", "avx2", "bmi2", "sse41", "popcnt", "ssse3", "sse2")
        ):
            if token in name:
                return (100 - i, path)
        return (0, path)

    return max(paths, key=lambda p: score(p))


def _exes_in_dir(d: Path) -> List[str]:
    if not d.is_dir():
        return []
    out: List[str] = []
    if sys.platform == "win32":
        out.extend(str(p) for p in d.glob("stockfish*.exe") if p.is_file())
    else:
        for name in ("stockfish", "stockfish.exe"):
            p = d / name
            if p.is_file():
                out.append(str(p))
        out.extend(str(p) for p in d.glob("stockfish*") if p.is_file() and os.access(p, os.X_OK))
    return out


def _candidates_from_path_label(raw: Optional[str], label: str) -> List[Tuple[int, str, str]]:
    """Return list of (priority, source_note, absolute_file_path)."""
    if not raw:
        return []
    expanded = _expand_path(raw)
    rows: List[Tuple[int, str, str]] = []

    if os.path.isfile(expanded):
        rows.append((100, f"{label} (file)", expanded))
        return rows

    if os.path.isdir(expanded):
        picks = _exes_in_dir(Path(expanded))
        best = _pick_best_stockfish_exe(picks)
        if best:
            rows.append((95, f"{label} (folder → {os.path.basename(best)})", best))
    return rows


def resolve_stockfish() -> StockfishResolution:
    env_path = _clean_env_path(os.getenv("STOCKFISH_PATH"))
    env_dir_only = _clean_env_path(os.getenv("STOCKFISH_DIR"))

    tried: List[str] = []
    ranked: List[Tuple[int, str, str]] = []

    for pri, src, fp in _candidates_from_path_label(env_path, "STOCKFISH_PATH"):
        ranked.append((pri, src, fp))
        tried.append(f"{src}: {fp}")

    for pri, src, fp in _candidates_from_path_label(env_dir_only, "STOCKFISH_DIR"):
        ranked.append((pri, src, fp))
        tried.append(f"{src}: {fp}")

    # Any Stockfish binary placed in backend/ (including official long Windows names)
    backend_files: List[str] = []
    for name in ("stockfish.exe", "stockfish"):
        p = BACKEND_DIR / name
        if p.is_file():
            backend_files.append(str(p.resolve()))
    if sys.platform == "win32":
        backend_files.extend(str(p) for p in BACKEND_DIR.glob("stockfish*.exe") if p.is_file())
    else:
        p = BACKEND_DIR / "stockfish"
        if p.is_file():
            backend_files.append(str(p.resolve()))
    best_bg = _pick_best_stockfish_exe(list(dict.fromkeys(backend_files)))
    if best_bg:
        ranked.append((85, f"backend ({os.path.basename(best_bg)})", best_bg))
        tried.append(f"backend: {best_bg}")

    # PATH — standard install / winget / choco often register stockfish.exe
    for exe_name in ("stockfish.exe", "stockfish"):
        path_match = shutil.which(exe_name)
        if path_match and os.path.isfile(path_match):
            ranked.append((50, "PATH", os.path.abspath(path_match)))
            tried.append(f"PATH ({exe_name}): {path_match}")
            break

    # Docker / apt / Homebrew typical locations when PATH is minimal
    if sys.platform != "win32":
        for p in ("/usr/games/stockfish", "/usr/bin/stockfish", "/opt/homebrew/bin/stockfish"):
            if os.path.isfile(p) and os.access(p, os.X_OK):
                ranked.append((45, f"well-known:{p}", p))
                tried.append(f"fixed:{p}")

    seen: set[str] = set()
    ranked.sort(key=lambda x: -x[0])
    for pri, source, fp in ranked:
        norm = os.path.normcase(os.path.abspath(fp))
        if norm in seen:
            continue
        seen.add(norm)
        if os.path.isfile(fp):
            return StockfishResolution(
                path=os.path.abspath(fp),
                source=source,
                checked_env=env_path,
                exists=True,
                message=f"Stockfish ready via {source}.",
            )

    hint = (
        " On Windows, the downloaded .zip usually contains a long file name like "
        "`stockfish-windows-x86-64-avx2.exe`. Set STOCKFISH_PATH to the full path of that file, "
        "or to the folder containing it. You can also copy that .exe into `backend/`."
    )

    if env_path:
        expanded = _expand_path(env_path)
        msg = f"STOCKFISH_PATH is set but no usable executable was found ({expanded}).{hint}"
        if tried:
            msg += " Checked: " + "; ".join(tried[:8])
        return StockfishResolution(
            path=None,
            source="missing",
            checked_env=env_path,
            exists=False,
            message=msg,
        )

    msg = "Stockfish was not found. Set STOCKFISH_PATH in backend/.env or place a stockfish*.exe in the backend folder." + hint
    if tried:
        msg += " Checked: " + "; ".join(tried[:8])
    return StockfishResolution(
        path=None,
        source="missing",
        checked_env=None,
        exists=False,
        message=msg,
    )
