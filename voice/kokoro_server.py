# /// script
# requires-python = ">=3.10"
# dependencies = [
#   "fastapi>=0.115.0",
#   "uvicorn>=0.32.0",
#   "soundfile>=0.12.1",
#   "kokoro-onnx>=0.4.4",
# ]
# ///
"""
BandOn Local Natural Voice Server — Kokoro-82M (Apache 2.0)
Run with:  uv run voice/kokoro_server.py

Provides natural human-like US & UK voices for TOEFL 2026 & IELTS Listening/Speaking:
  - af_heart   (US Female, warm conversational)
  - am_michael (US Male, professor / interviewer)
  - bf_emma    (UK Female, IELTS Listening)
  - bm_george  (UK Male, IELTS Examiner)

Place `kokoro-v1.0.onnx` and `voices-v1.0.bin` inside `voice/models/`
(or set KOKORO_MODEL_PATH / KOKORO_VOICES_PATH).
"""

from __future__ import annotations

import io
import os
from pathlib import Path
from typing import Literal

import soundfile as sf
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

MODEL_DIR = Path(os.getenv("KOKORO_MODEL_DIR", Path(__file__).parent / "models"))
MODEL_PATH = Path(os.getenv("KOKORO_MODEL_PATH", MODEL_DIR / "kokoro-v1.0.onnx"))
VOICES_PATH = Path(os.getenv("KOKORO_VOICES_PATH", MODEL_DIR / "voices-v1.0.bin"))

app = FastAPI(title="BandOn Kokoro-82M Local Voice Server", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_kokoro = None


def _get_engine():
    global _kokoro
    if _kokoro is not None:
        return _kokoro
    if not MODEL_PATH.exists() or not VOICES_PATH.exists():
        raise FileNotFoundError(
            f"Missing Kokoro ONNX files in {MODEL_DIR}. "
            "Download kokoro-v1.0.onnx & voices-v1.0.bin (Apache 2.0)."
        )
    from kokoro_onnx import Kokoro  # lazy import for fast startup

    _kokoro = Kokoro(str(MODEL_PATH), str(VOICES_PATH))
    return _kokoro


class SpeechRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000)
    voice: Literal["af_heart", "am_michael", "bf_emma", "bm_george"] = "af_heart"
    speed: float = Field(1.0, ge=0.75, le=1.35)


@app.get("/health")
def health():
    ready = MODEL_PATH.exists() and VOICES_PATH.exists()
    return {
        "status": "ok",
        "model": "kokoro-82m-onnx",
        "license": "Apache-2.0",
        "weights_ready": ready,
        "voices": ["af_heart", "am_michael", "bf_emma", "bm_george"],
    }


@app.post("/v1/audio/speech")
def synthesize(req: SpeechRequest):
    try:
        engine = _get_engine()
        lang = "en-gb" if req.voice.startswith("b") else "en-us"
        samples, sample_rate = engine.create(
            req.text, voice=req.voice, speed=req.speed, lang=lang
        )
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    buf = io.BytesIO()
    sf.write(buf, samples, sample_rate, format="WAV")
    buf.seek(0)
    return StreamingResponse(buf, media_type="audio/wav")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=int(os.getenv("VOICE_PORT", "8790")))
