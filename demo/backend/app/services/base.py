from typing import Literal

from pydantic import BaseModel

ServiceName = Literal["mocovoice", "openai", "anthropic"]
Status = Literal["ok", "error", "timeout"]


class ServiceResult(BaseModel):
    service: ServiceName
    status: Status
    transcript: str = ""
    minutes: str = ""
    error: str = ""
    elapsed_ms: int = 0


class AudioPayload(BaseModel):
    content_type: str
    filename: str
    size_bytes: int
