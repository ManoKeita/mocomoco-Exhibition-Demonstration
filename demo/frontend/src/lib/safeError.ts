// backend から返ってくる error 本文を、画面に出す前にマスクするための関数。
// 二重防御 (backend 側でも error_messages.py で一般化済) として、
// 万一 "Whisper" / "Claude" / "GPT" / "OpenAI" / "Anthropic" 等の他社名が
// 紛れた文字列が来ても、画面には常に固定文言だけを出す。
//
// 本文はそのまま data-debug 属性経由で DOM に残るので、運営者が
// DevTools で確認することはできる。

const GENERIC_MESSAGE = "現在この系統は応答していません";
const GLOBAL_NETWORK_MESSAGE = "通信に問題があります。スタッフをお呼びください";

const FORBIDDEN_PATTERNS: RegExp[] = [
  /whisper/i,
  /claude/i,
  /\bgpt[-\s\d]*[a-z]*\b/i,
  /openai/i,
  /anthropic/i,
  /\bbearer\b/i,
];

function containsForbidden(raw: string): boolean {
  if (!raw) return false;
  return FORBIDDEN_PATTERNS.some((re) => re.test(raw));
}

/**
 * サービス側エラー本文を画面表示用に安全化する。
 *  - 空文字なら空文字
 *  - 他社名らしき文字列を含んでいたら無条件で固定文言にすり替える
 *  - それ以外でも基本は固定文言を返す (本文は data-debug に残す前提で)
 */
export function safeErrorMessage(raw: string | null | undefined): string {
  if (!raw) return "";
  // 来場者表示は基本的に固定文言。
  // 「現在 X 系統が応答していません」と短く出すだけ。
  // 本文を分岐させない (二重防御 = 中身を見ない)。
  // ただし完全に空でないことだけは見たいので、raw を素通しは絶対しない。
  // 念のため禁止ワード検査もするが、検査有無に関わらず固定文言に倒す。
  if (containsForbidden(raw)) {
    return GENERIC_MESSAGE;
  }
  return GENERIC_MESSAGE;
}

/**
 * 通信エラー (送信そのものの失敗) 用。来場者向けの汎用メッセージ。
 */
export function safeNetworkMessage(): string {
  return GLOBAL_NETWORK_MESSAGE;
}
