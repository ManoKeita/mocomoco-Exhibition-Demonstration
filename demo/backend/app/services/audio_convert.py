"""ブラウザ録音 (webm/opus, mp4/aac) を mocoVoice REST が受ける wav に変換する。

mocoVoice REST API は POST /transcriptions/{id}/transcribe で webm/opus を 400 で拒むため、
受信した音声を一度 pydub (内部で ffmpeg を呼ぶ) で 16kHz mono PCM の WAV にしてから
3 系統に流す。OpenAI Whisper / Anthropic 経由 (Whisper) も wav を問題なく食えるため、
3 サービスへの入力を WAV に統一する。
"""

from __future__ import annotations

import io
import logging
import os
from pathlib import Path

from pydub import AudioSegment

logger = logging.getLogger(__name__)


def _detect_ffmpeg() -> str:
    """ffmpeg/ffprobe のパスを決める。

    順序:
      1. 環境変数 FFMPEG_DIR の bin/ を使う
      2. PATH 上の ffmpeg
      3. winget が入れる Gyan.FFmpeg の標準パス (Windows 想定)
    """
    env_dir = os.environ.get("FFMPEG_DIR")
    if env_dir:
        cand = Path(env_dir) / "ffmpeg.exe"
        if cand.is_file():
            return str(cand)

    from shutil import which

    on_path = which("ffmpeg")
    if on_path:
        return on_path

    winget_default = Path(
        r"C:\Users\Manok\AppData\Local\Microsoft\WinGet\Packages"
        r"\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe"
        r"\ffmpeg-8.1.1-full_build\bin\ffmpeg.exe"
    )
    if winget_default.is_file():
        return str(winget_default)

    return ""


_FFMPEG_PATH = _detect_ffmpeg()
if _FFMPEG_PATH:
    _bin_dir = str(Path(_FFMPEG_PATH).parent)
    # AudioSegment の属性だけだと pydub 内部の ffprobe lookup が PATH を見にいく
    # 経路があるので PATH 自体も先頭に足しておく (もっとも確実)
    if _bin_dir not in os.environ.get("PATH", ""):
        os.environ["PATH"] = _bin_dir + os.pathsep + os.environ.get("PATH", "")
    AudioSegment.converter = _FFMPEG_PATH
    AudioSegment.ffmpeg = _FFMPEG_PATH
    _ffprobe = str(Path(_bin_dir) / "ffprobe.exe")
    if Path(_ffprobe).is_file():
        AudioSegment.ffprobe = _ffprobe
    logger.info("audio_convert: ffmpeg=%s", _FFMPEG_PATH)
else:
    logger.warning("audio_convert: ffmpeg not found; conversion will fail for webm/mp4")


_WAV_FORMATS = {"audio/wav", "audio/wave", "audio/x-wav"}


def needs_conversion(content_type: str) -> bool:
    """wav 以外なら変換が必要。"""
    return (content_type or "").split(";")[0].strip().lower() not in _WAV_FORMATS


def to_wav_16k_mono(
    audio_bytes: bytes, content_type: str
) -> tuple[bytes, str, str]:
    """音声を 16kHz mono の WAV に正規化して返す。

    Returns: (new_bytes, new_filename, new_content_type)
    """
    if not needs_conversion(content_type):
        return audio_bytes, "audio.wav", "audio/wav"

    src_format = _content_type_to_format(content_type)
    try:
        seg = AudioSegment.from_file(io.BytesIO(audio_bytes), format=src_format)
    except Exception as e:  # noqa: BLE001
        logger.warning(
            "audio_convert: from_file failed (format=%s len=%d): %s: %s",
            src_format,
            len(audio_bytes),
            type(e).__name__,
            e,
        )
        # 推測が外れている可能性 — format 指定なしで再挑戦
        seg = AudioSegment.from_file(io.BytesIO(audio_bytes))

    seg = seg.set_frame_rate(16000).set_channels(1).set_sample_width(2)
    out = io.BytesIO()
    seg.export(out, format="wav")
    return out.getvalue(), "audio.wav", "audio/wav"


def _content_type_to_format(content_type: str) -> str:
    """pydub が `format=` で受け取れるキー名に丸める。"""
    ct = (content_type or "").split(";")[0].strip().lower()
    if ct.startswith("audio/webm"):
        return "webm"
    if ct.startswith("audio/ogg"):
        return "ogg"
    if ct.startswith("audio/mp4") or ct.startswith("audio/m4a"):
        return "mp4"
    if ct.startswith("audio/mpeg") or ct.startswith("audio/mp3"):
        return "mp3"
    return "wav"
