import asyncio
import logging
import os as _os

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.services import anthropic_service, audio_convert, mocovoice, openai_service
from app.services.base import ServiceResult
from app.services.error_messages import safe

logging.basicConfig(level=logging.INFO, force=True)
logger = logging.getLogger(__name__)


app = FastAPI(title="Exhibition Demo API", version="0.3.0")

_default_origins = "http://localhost:3000,http://127.0.0.1:3000"
_allowed_origins = [
    o.strip()
    for o in _os.environ.get("ALLOWED_ORIGINS", _default_origins).split(",")
    if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/health")
async def health() -> dict:
    return {
        "status": "ok",
        "services": {
            "mocovoice": bool(settings.mocovoice_api_key),
            "openai": bool(settings.openai_api_key),
            "anthropic": bool(settings.anthropic_api_key),
        },
        "max_audio_seconds": settings.max_audio_seconds,
    }


_COMPARE_HARD_LIMIT_SEC = 200.0
_SERVICE_ORDER: tuple[str, ...] = ("mocovoice", "openai", "anthropic")


def _exception_to_result(service_id: str, exc: BaseException) -> ServiceResult:
    logger.warning("service %s raised: %s: %s", service_id, type(exc).__name__, exc)
    return ServiceResult(
        service=service_id,  # type: ignore[arg-type]
        status="error",
        error=safe("service_failed"),
        elapsed_ms=0,
    )


def _timeout_result(service_id: str) -> ServiceResult:
    return ServiceResult(
        service=service_id,  # type: ignore[arg-type]
        status="timeout",
        error=safe("transcribe_timeout"),
        elapsed_ms=int(_COMPARE_HARD_LIMIT_SEC * 1000),
    )


@app.post("/api/compare")
async def compare(file: UploadFile = File(...)) -> dict:
    if file.size and file.size > 50 * 1024 * 1024:
        raise HTTPException(status_code=413, detail=safe("request_too_large"))

    audio_bytes = await file.read()
    filename = file.filename or "audio.webm"
    content_type = file.content_type or "audio/webm"

    logger.info(
        "Received %s (%d bytes, %s). Fan-out to 3 services.",
        filename,
        len(audio_bytes),
        content_type,
    )

    # mocoVoice REST が webm/opus を 400 で弾くため、ブラウザ録音は wav に揃えてから流す。
    # OpenAI / Anthropic 側 (Whisper) も wav を問題なく食える。
    if audio_convert.needs_conversion(content_type):
        try:
            audio_bytes, filename, content_type = audio_convert.to_wav_16k_mono(
                audio_bytes, content_type
            )
            logger.info(
                "Converted to %s (%d bytes, %s)", filename, len(audio_bytes), content_type
            )
        except Exception as e:  # noqa: BLE001
            logger.warning(
                "audio convert failed (%s: %s) — sending original bytes as-is",
                type(e).__name__,
                e,
            )

    tasks = [
        mocovoice.process(audio_bytes, filename, content_type),
        openai_service.process(audio_bytes, filename, content_type),
        anthropic_service.process(audio_bytes, filename, content_type),
    ]

    try:
        raw_results = await asyncio.wait_for(
            asyncio.gather(*tasks, return_exceptions=True),
            timeout=_COMPARE_HARD_LIMIT_SEC,
        )
    except asyncio.TimeoutError:
        logger.warning("compare overall timeout (%.1fs)", _COMPARE_HARD_LIMIT_SEC)
        results: list[ServiceResult] = [_timeout_result(sid) for sid in _SERVICE_ORDER]
    else:
        results = []
        for sid, r in zip(_SERVICE_ORDER, raw_results):
            if isinstance(r, BaseException):
                results.append(_exception_to_result(sid, r))
            else:
                results.append(r)  # type: ignore[arg-type]

    return {
        "results": [r.model_dump() for r in results],
        "audio": {
            "filename": filename,
            "size_bytes": len(audio_bytes),
            "content_type": content_type,
        },
    }
