from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parent.parent.parent / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    mocovoice_api_key: str = ""
    mocovoice_api_url: str = "https://api.mocomoco.ai/api/v1"

    openai_api_key: str = ""
    openai_whisper_model: str = "whisper-1"
    openai_chat_model: str = "gpt-4o"

    anthropic_api_key: str = ""
    anthropic_model: str = "claude-opus-4-7"

    app_port: int = 8000
    app_host: str = "0.0.0.0"
    max_audio_seconds: int = 90


settings = Settings()
