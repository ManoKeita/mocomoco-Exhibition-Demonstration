import io
import logging
import time

from openai import AsyncOpenAI

from app.config import settings
from app.services.base import ServiceResult
from app.services.error_messages import safe
from app.services.prompts import MINUTES_PROMPT

logger = logging.getLogger(__name__)

# A社カラム用の 2 段構成パイプライン (文字起こし API + 要約 API)。
# 画面ラベル「A社」のソース。ServiceResult.error には抽象表現を入れる。


_SDK_TIMEOUT_SEC = 60.0


async def process(audio_bytes: bytes, filename: str, content_type: str) -> ServiceResult:
    started = time.monotonic()

    def _elapsed() -> int:
        return int((time.monotonic() - started) * 1000)

    if not settings.openai_api_key:
        return ServiceResult(
            service="openai",
            status="error",
            error=safe("service_key_missing"),
            elapsed_ms=_elapsed(),
        )

    client = AsyncOpenAI(api_key=settings.openai_api_key, timeout=_SDK_TIMEOUT_SEC)

    try:
        audio_file = io.BytesIO(audio_bytes)
        audio_file.name = filename
        transcript_resp = await client.audio.transcriptions.create(
            model=settings.openai_whisper_model,
            file=audio_file,
            response_format="text",
        )
        transcript = str(transcript_resp).strip()

        chat = await client.chat.completions.create(
            model=settings.openai_chat_model,
            messages=[
                {"role": "system", "content": MINUTES_PROMPT},
                {"role": "user", "content": f"以下が文字起こしです:\n\n{transcript}"},
            ],
            temperature=0.2,
        )
        minutes = chat.choices[0].message.content or ""

        return ServiceResult(
            service="openai",
            status="ok",
            transcript=transcript,
            minutes=minutes.strip(),
            elapsed_ms=_elapsed(),
        )

    except Exception as e:  # noqa: BLE001
        logger.warning("openai_service failed: %s: %s", type(e).__name__, e)
        return ServiceResult(
            service="openai",
            status="error",
            error=safe("service_failed"),
            elapsed_ms=_elapsed(),
        )
