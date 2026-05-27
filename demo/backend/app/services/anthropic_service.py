import io
import logging
import time

from anthropic import AsyncAnthropic
from openai import AsyncOpenAI

from app.config import settings
from app.services.base import ServiceResult
from app.services.error_messages import safe
from app.services.prompts import MINUTES_PROMPT

logger = logging.getLogger(__name__)

# B社カラム用の 2 段構成パイプライン (文字起こし API + 要約 API)。
# 画面ラベル「B社」のソース。ServiceResult.error には抽象表現を入れる。


_SDK_TIMEOUT_SEC = 60.0


async def process(audio_bytes: bytes, filename: str, content_type: str) -> ServiceResult:
    started = time.monotonic()

    def _elapsed() -> int:
        return int((time.monotonic() - started) * 1000)

    if not settings.openai_api_key:
        return ServiceResult(
            service="anthropic",
            status="error",
            error=safe("asr_key_missing"),
            elapsed_ms=_elapsed(),
        )
    if not settings.anthropic_api_key:
        return ServiceResult(
            service="anthropic",
            status="error",
            error=safe("llm_key_missing"),
            elapsed_ms=_elapsed(),
        )

    openai_client = AsyncOpenAI(api_key=settings.openai_api_key, timeout=_SDK_TIMEOUT_SEC)
    anthropic_client = AsyncAnthropic(
        api_key=settings.anthropic_api_key, timeout=_SDK_TIMEOUT_SEC
    )

    try:
        audio_file = io.BytesIO(audio_bytes)
        audio_file.name = filename
        transcript_resp = await openai_client.audio.transcriptions.create(
            model=settings.openai_whisper_model,
            file=audio_file,
            response_format="text",
        )
        transcript = str(transcript_resp).strip()

        message = await anthropic_client.messages.create(
            model=settings.anthropic_model,
            max_tokens=2048,
            system=MINUTES_PROMPT,
            messages=[
                {"role": "user", "content": f"以下が文字起こしです:\n\n{transcript}"},
            ],
        )
        minutes_parts = [
            block.text for block in message.content if getattr(block, "type", "") == "text"
        ]
        minutes = "\n".join(minutes_parts).strip()

        return ServiceResult(
            service="anthropic",
            status="ok",
            transcript=transcript,
            minutes=minutes,
            elapsed_ms=_elapsed(),
        )

    except Exception as e:  # noqa: BLE001
        logger.warning("anthropic_service failed: %s: %s", type(e).__name__, e)
        return ServiceResult(
            service="anthropic",
            status="error",
            error=safe("service_failed"),
            elapsed_ms=_elapsed(),
        )
