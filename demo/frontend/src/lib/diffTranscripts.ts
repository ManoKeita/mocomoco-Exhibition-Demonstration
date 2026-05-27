import { diffChars, type Change } from "diff";

export type DiffLevel = "normal" | "green" | "orange";

export interface DiffSpan {
  text: string;
  level: DiffLevel;
}

type PerCharClass = "match" | "insert" | "substitute";

// other 側に対して mocoVoice の各文字位置がどう分類されるかを返す。
// - match     : 共通 (他社にもこの位置にある)
// - insert    : mocoVoice だけにある (前後に他社固有チャンクが付かない = 挿入)
// - substitute: mocoVoice の文字だが、他社が同じ位置に「別の文字」を出している (= 置換)
function classifyAgainst(mocovoice: string, other: string): PerCharClass[] {
  const result: PerCharClass[] = new Array(mocovoice.length).fill("match");
  if (!mocovoice || !other) {
    // どちらかが空 → mocoVoice 全体を insert として扱う
    return result.map(() => "insert");
  }
  const parts: Change[] = diffChars(mocovoice, other);

  let posM = 0;
  for (let k = 0; k < parts.length; k++) {
    const part = parts[k];
    if (part.removed) {
      const prev = parts[k - 1];
      const next = parts[k + 1];
      const isSubstitute = Boolean(prev?.added) || Boolean(next?.added);
      const tag: PerCharClass = isSubstitute ? "substitute" : "insert";
      for (let j = 0; j < part.value.length; j++) {
        result[posM + j] = tag;
      }
      posM += part.value.length;
    } else if (part.added) {
      // 他社にしかない文字。mocoVoice のインデックスは進めない。
    } else {
      // 共通 → match のまま
      posM += part.value.length;
    }
  }
  return result;
}

/**
 * mocoVoice の transcript 各文字に対する diff レベルを返す。
 *  - 緑 (green)  : A社にも B社にもこの位置に対応する文字が無い (= mocoVoice 独自)
 *  - 橙 (orange) : A社・B社の少なくとも一方がこの位置に別の文字を出していて、もう一方とも合っていない (= 置換ミス候補)
 *  - 通常 (normal): A社か B社のどちらかが mocoVoice と一致 (= 半数同意ならノイズ扱い)
 *
 * 同一レベルが連続する文字列はマージして DiffSpan[] にして返す。
 */
export function diffMocovoiceTranscript(
  mocovoice: string,
  openai: string,
  anthropic: string,
): DiffSpan[] {
  if (!mocovoice) return [];

  // 比較対象がいずれも空なら装飾しない
  if (!openai && !anthropic) {
    return [{ text: mocovoice, level: "normal" }];
  }

  const a = classifyAgainst(mocovoice, openai);
  const b = classifyAgainst(mocovoice, anthropic);

  const levels: DiffLevel[] = new Array(mocovoice.length);
  for (let i = 0; i < mocovoice.length; i++) {
    if (a[i] === "match" || b[i] === "match") {
      levels[i] = "normal";
    } else if (a[i] === "insert" && b[i] === "insert") {
      levels[i] = "green";
    } else {
      // どちらか/両方が substitute、または insert + substitute の混在
      levels[i] = "orange";
    }
  }

  // 同一レベル連続区間をまとめる
  const spans: DiffSpan[] = [];
  let cur: DiffSpan | null = null;
  for (let i = 0; i < mocovoice.length; i++) {
    const ch = mocovoice[i];
    const lv = levels[i];
    if (cur && cur.level === lv) {
      cur.text += ch;
    } else {
      if (cur) spans.push(cur);
      cur = { text: ch, level: lv };
    }
  }
  if (cur) spans.push(cur);
  return spans;
}
