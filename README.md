[README.md](https://github.com/user-attachments/files/28289262/README.md)
# mocomoco 展示会デモ

AIチャット／会話デモアプリケーション

---

## 概要

**mocomoco** は展示会向けに開発されたAI会話デモです。  
OpenAI・Anthropic (Claude)・mocomoco API を組み合わせ、インタラクティブなチャット体験を提供します。

---

## 技術スタック

- **言語**: TypeScript / JavaScript
- **API**: OpenAI API / Anthropic Claude API / mocomoco API

---

## セットアップ

### 1. リポジトリをクローン

```bash
git clone https://github.com/your-org/mocomoco.git
cd mocomoco
```

### 2. 依存関係をインストール

```bash
npm install
```

### 3. 環境変数を設定

`.env.example` をコピーして `.env` を作成し、各APIキーを入力してください。

```bash
cp .env.example .env
```

> ⚠️ `.env` には機密情報が含まれます。**絶対にGitにコミットしないでください。**  
> `.gitignore` に `.env` が含まれていることを確認してください。

### 4. 起動

```bash
npm run dev
```

---

## 環境変数一覧

| 変数名 | 説明 |
|---|---|
| `OPENAI_API_KEY` | OpenAI APIキー |
| `ANTHROPIC_API_KEY` | Anthropic Claude APIキー |
| `MOCOMOCO_API_KEY` | mocomoco APIキー |
| `MOCOMOCO_API_BASE_URL` | mocomoco APIのベースURL |

詳細は `.env.example` を参照してください。

---

## .gitignore 推奨設定

以下が `.gitignore` に含まれていることを確認してください。

```
.env
node_modules/
dist/
```

---

## 注意事項

- 展示会用デモのため、本番運用には別途セキュリティレビューが必要です。
- APIキーは各自の環境に合わせて `.env` に設定してください。
- `.env` ファイルを共有する場合は、Slack等の安全な手段を使用してください。

---

## ライセンス



# ============================================================
# mocomoco 展示会デモ — 環境変数
# ============================================================
# ⚠️ このファイルは Git にコミットしないでください！
# ⚠️ Do NOT commit this file to Git!
# ============================================================


# --- OpenAI ---
OPENAI_API_KEY=

# --- Anthropic (Claude) ---
ANTHROPIC_API_KEY=

# --- mocomoco API ---
MOCOMOCO_API_KEY=
MOCOMOCO_API_BASE_URL=https://api.mocomoco.example.com


Internal use only — 展示会開発チーム


# ============================================================
# mocomoco 展示会デモ — 環境変数テンプレート
# ============================================================
# このファイルをコピーして .env を作成し、各値を入力してください。
#   cp .env.example .env
#
# ⚠️ .env は Git にコミットしないでください。
# ============================================================

# --- OpenAI ---
OPENAI_API_KEY=your_openai_api_key_here

# --- Anthropic (Claude) ---
ANTHROPIC_API_KEY=your_anthropic_api_key_here

# --- mocomoco API ---
MOCOMOCO_API_KEY=your_mocomoco_api_key_here
MOCOMOCO_API_BASE_URL=https://api.mocomoco.example.com

