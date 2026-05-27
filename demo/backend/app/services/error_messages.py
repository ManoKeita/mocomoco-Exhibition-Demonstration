"""来場者の画面に出して安全なエラー文言。

backend が ServiceResult.error にセットする文字列は、frontend がそのまま
画面に出す経路がある。他社名 (Whisper / Claude / GPT / OpenAI / Anthropic /
Bearer 等) が漏れると A社/B社 匿名化が崩れるため、外向け文言はここに集約する。

実際の例外内容は logger.warning / .error 側に残し、ユーザー向けは抽象表現に倒す。
"""

from __future__ import annotations

SAFE_ERRORS: dict[str, str] = {
    "asr_key_missing": "文字起こし API キーが未設定",
    "llm_key_missing": "要約 API キーが未設定",
    "service_key_missing": "サービス API キーが未設定",
    "asr_failed": "文字起こしに失敗しました",
    "llm_failed": "要約に失敗しました",
    "service_failed": "サービス側で問題が発生しました",
    "transcribe_timeout": "文字起こしに時間がかかりすぎました",
    "summary_timeout": "要約に時間がかかりすぎました",
    "request_too_large": "音声ファイルが上限を超えています",
    "upload_failed": "音声のアップロードに失敗しました",
    "generic": "サービス側で問題が発生しました",
}


def safe(key: str) -> str:
    """SAFE_ERRORS 辞書から取り出す。未知キーは generic にフォールバック。"""
    return SAFE_ERRORS.get(key, SAFE_ERRORS["generic"])
