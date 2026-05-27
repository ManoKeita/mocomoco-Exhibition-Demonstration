# 展示会比較デモ (mocoVoice vs A社 vs B社)

同じ音声を 3 系統に流して、文字起こし + 議事録を並列表示するだけの最小デモ。

- mocoVoice: 1 API で文字起こし + 議事録
- A社 (OpenAI): Whisper で文字起こし + GPT-4o で議事録
- B社 (Anthropic): Whisper で文字起こし + Claude で議事録

## 起動

### backend (FastAPI, port 8000)
```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -e .
copy ..\.env.example ..\.env   # API キーを記入
python -m uvicorn app.main:app --port 8000
```

### frontend (Next.js, port 3000)
```powershell
cd frontend
npm install
npm run dev
```

## `.env`
```
MOCOVOICE_API_KEY=...
OPENAI_API_KEY=...
ANTHROPIC_API_KEY=...
```

## エンドポイント
- `GET /health` — 各サービスのキー設定状況
- `POST /api/compare` (multipart `file`) — 3 並列で文字起こし + 議事録を返す
