import asyncio
import logging
import time
from typing import Any

import httpx

from app.config import settings
from app.services.base import ServiceResult
from app.services.error_messages import safe

logger = logging.getLogger(__name__)


# 公式 mocoVoice REST API フロー:
#  1. POST /transcriptions/upload          → audio_upload_url + transcription_id
#  2. PUT  <audio_upload_url>              → 音声バイナリを S3 互換署名付き URL に直接 PUT
#  3. POST /transcriptions/{id}/transcribe → 書き起こし開始
#  4. GET  /transcriptions/{id}            → ポーリング (status == COMPLETED)
#  5. GET  <transcription_path>            → transcript JSON (署名付き URL)
#  6. POST /transcriptions/{id}/summary    → 要約生成トリガ
#  7. GET  /transcriptions/{id}/summary    → 要約ポーリング (片側成立を許容)


_TRANSCRIBE_INITIAL_DELAY = 1.5  # 短い発話で初動を待ちすぎないよう、最初のみ短く
_TRANSCRIBE_POLL_INTERVAL = 5.0
_TRANSCRIBE_POLL_MAX = 30  # 5s * 30 = 150s (30s 録音でも mocoVoice 側が遅いことがあるため広めに)

_SUMMARY_POLL_INTERVAL = 3.0
_SUMMARY_POLL_MAX = 10  # 3s * 10 = 30s (summary は実測 10-15s で COMPLETED)


def _extract_transcript_text(data: Any) -> str:
    """transcript JSON から本文を防御的に取り出す。"""
    if data is None:
        return ""
    if isinstance(data, str):
        return data.strip()
    if isinstance(data, dict):
        for key in ("text", "transcript", "transcription", "body"):
            val = data.get(key)
            if isinstance(val, str) and val.strip():
                return val.strip()
        # segments / utterances 系の配列を連結
        for key in ("segments", "utterances", "results"):
            arr = data.get(key)
            if isinstance(arr, list) and arr:
                pieces: list[str] = []
                for seg in arr:
                    if isinstance(seg, dict):
                        t = seg.get("text") or seg.get("transcript") or seg.get("body")
                        if isinstance(t, str) and t.strip():
                            pieces.append(t.strip())
                    elif isinstance(seg, str):
                        pieces.append(seg.strip())
                if pieces:
                    return "\n".join(pieces)
        # 取れなかった: debug 用に dump (500 文字)
        return str(data)[:500]
    if isinstance(data, list):
        pieces = []
        for seg in data:
            if isinstance(seg, dict):
                t = seg.get("text") or seg.get("transcript") or seg.get("body")
                if isinstance(t, str) and t.strip():
                    pieces.append(t.strip())
            elif isinstance(seg, str):
                pieces.append(seg.strip())
        if pieces:
            return "\n".join(pieces)
        return str(data)[:500]
    return str(data)[:500]


def _extract_summary_text(data: Any) -> str:
    """summary JSON から本文を防御的に取り出す。

    実 API レスポンス: {"transcription_id": ..., "summarized_text": "...", "status": "COMPLETED"}
    """
    if data is None:
        return ""
    if isinstance(data, str):
        return data.strip()
    if isinstance(data, dict):
        for key in ("summarized_text", "summary", "text", "body", "content"):
            val = data.get(key)
            if isinstance(val, str) and val.strip():
                return val.strip()
        return ""
    return ""


async def process(
    audio_bytes: bytes,
    filename: str,
    content_type: str,
) -> ServiceResult:
    started = time.monotonic()

    def _elapsed() -> int:
        return int((time.monotonic() - started) * 1000)

    if not settings.mocovoice_api_key:
        return ServiceResult(
            service="mocovoice",
            status="error",
            error=safe("service_key_missing"),
            elapsed_ms=_elapsed(),
        )

    api_headers = {"X-API-KEY": settings.mocovoice_api_key}

    try:
        async with httpx.AsyncClient(
            base_url=settings.mocovoice_api_url,
            headers=api_headers,
            timeout=httpx.Timeout(connect=10.0, read=3600.0, write=3600.0, pool=10.0),
        ) as client:
            # === 1. upload URL 取得 ===
            # 必須フィールドのみ。空文字を送ると mocoVoice 側で 422 "body.1: JSON decode error"
            # を返してくるので、未指定のオプションは body から除外する。
            upload_body: dict[str, Any] = {
                "filename": filename,
                "language": "ja",
                "transcription_model": "default",
            }
            resp = await client.post("/transcriptions/upload", json=upload_body)
            logger.info("mocovoice upload: status=%s", resp.status_code)
            resp.raise_for_status()
            upload_json = resp.json()
            audio_upload_url = upload_json.get("audio_upload_url")
            transcription_id = upload_json.get("transcription_id")
            if not audio_upload_url or not transcription_id:
                logger.warning(
                    "mocovoice upload response missing fields: %s", upload_json
                )
                return ServiceResult(
                    service="mocovoice",
                    status="error",
                    error=safe("upload_failed"),
                    elapsed_ms=_elapsed(),
                )
            logger.info("mocovoice upload ok: transcription_id=%s", transcription_id)

            # === 2. 音声を署名付き URL に PUT (認証ヘッダ無し) ===
            async with httpx.AsyncClient(
                timeout=httpx.Timeout(connect=10.0, read=3600.0, write=3600.0, pool=10.0),
            ) as raw_client:
                put_resp = await raw_client.put(
                    audio_upload_url,
                    content=audio_bytes,
                    headers={"Content-Type": content_type},
                )
                logger.info("mocovoice put audio: status=%s", put_resp.status_code)
                put_resp.raise_for_status()

            # === 3. 書き起こし開始 ===
            start_resp = await client.post(f"/transcriptions/{transcription_id}/transcribe")
            logger.info("mocovoice transcribe start: status=%s", start_resp.status_code)
            start_resp.raise_for_status()

            # === 4. ポーリング (COMPLETED) ===
            transcription_path: str = ""
            for i in range(_TRANSCRIBE_POLL_MAX):
                # 初動だけ短く待つ (短発話の体感劣化を防ぐ)
                wait = _TRANSCRIBE_INITIAL_DELAY if i == 0 else _TRANSCRIBE_POLL_INTERVAL
                await asyncio.sleep(wait)
                status_resp = await client.get(f"/transcriptions/{transcription_id}")
                logger.info(
                    "mocovoice poll[%d]: status=%s", i, status_resp.status_code
                )
                status_resp.raise_for_status()
                status_json = status_resp.json()
                raw_status = str(status_json.get("status", "")).upper()
                logger.info("mocovoice transcription status=%s", raw_status)
                if raw_status == "COMPLETED":
                    transcription_path = status_json.get("transcription_path", "") or ""
                    break
                if raw_status in {"FAILED", "ERROR", "FAILURE"}:
                    logger.warning("mocovoice transcription failed: %s", status_json)
                    return ServiceResult(
                        service="mocovoice",
                        status="error",
                        error=safe("asr_failed"),
                        elapsed_ms=_elapsed(),
                    )
            else:
                return ServiceResult(
                    service="mocovoice",
                    status="timeout",
                    error=safe("transcribe_timeout"),
                    elapsed_ms=_elapsed(),
                )

            # === 5. transcript 本文取得 (署名付き URL → 認証ヘッダ無し) ===
            transcript_text = ""
            if transcription_path:
                async with httpx.AsyncClient(
                    timeout=httpx.Timeout(connect=10.0, read=120.0, write=60.0, pool=10.0),
                ) as raw_client:
                    tr_resp = await raw_client.get(transcription_path)
                    logger.info("mocovoice fetch transcript: status=%s", tr_resp.status_code)
                    tr_resp.raise_for_status()
                    try:
                        tr_data = tr_resp.json()
                    except Exception:  # noqa: BLE001
                        tr_data = tr_resp.text
                    transcript_text = _extract_transcript_text(tr_data)
            else:
                logger.info("mocovoice: transcription_path が空のため transcript 取得をスキップ")

            # === 6. 要約生成トリガ (失敗しても transcript は返す) ===
            minutes_text = ""
            try:
                sum_start_resp = await client.post(
                    f"/transcriptions/{transcription_id}/summary"
                )
                logger.info(
                    "mocovoice summary start: status=%s", sum_start_resp.status_code
                )
                if sum_start_resp.status_code in (200, 201, 202):
                    # === 7. 要約ポーリング ===
                    for i in range(_SUMMARY_POLL_MAX):
                        # 即時取得できる API もあるので最初に 1 回試す手もあるが、
                        # シンプルさのため sleep 先行で統一
                        await asyncio.sleep(_SUMMARY_POLL_INTERVAL)
                        sum_resp = await client.get(
                            f"/transcriptions/{transcription_id}/summary"
                        )
                        logger.info(
                            "mocovoice summary poll[%d]: status=%s",
                            i,
                            sum_resp.status_code,
                        )
                        if sum_resp.status_code == 404:
                            continue
                        if sum_resp.status_code == 200:
                            try:
                                sum_data = sum_resp.json()
                            except Exception:  # noqa: BLE001
                                sum_data = sum_resp.text
                            extracted = _extract_summary_text(sum_data)
                            if extracted:
                                minutes_text = extracted
                                break
                            # 200 だが本文空 → 生成中の可能性、継続
                            continue
                        # その他のステータスは諦めて抜ける
                        break
                else:
                    logger.info(
                        "mocovoice summary start non-2xx: body=%s",
                        sum_start_resp.text[:300],
                    )
            except Exception as e:  # noqa: BLE001
                logger.info("mocovoice summary skipped due to error: %s", e)

            return ServiceResult(
                service="mocovoice",
                status="ok",
                transcript=transcript_text,
                minutes=minutes_text,
                elapsed_ms=_elapsed(),
            )

    except Exception as e:  # noqa: BLE001 — 内部詳細はログ、画面は抽象表現に倒す
        logger.warning("mocovoice process failed: %s: %s", type(e).__name__, e)
        return ServiceResult(
            service="mocovoice",
            status="error",
            error=safe("service_failed"),
            elapsed_ms=_elapsed(),
        )
