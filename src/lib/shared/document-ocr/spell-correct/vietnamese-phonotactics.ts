/**
 * Tầng 1: Luật âm tiết học tiếng Việt (Vietnamese Phonotactics) & Lọc nhiễu OCR.
 * 100% thuần thuật toán, không phụ thuộc mô hình AI.
 */

const VALID_ONSETS = new Set([
  "",
  "b", "c", "ch", "d", "đ", "g", "gh", "gi", "h", "k", "kh", "l", "m", "n",
  "ng", "ngh", "nh", "p", "ph", "qu", "r", "s", "t", "th", "tr", "v", "x",
]);

const VALID_CODAS = new Set([
  "", "c", "ch", "m", "n", "ng", "nh", "p", "t",
]);

const VOWELS = new Set(["a", "ă", "â", "e", "ê", "i", "o", "ô", "ơ", "u", "ư", "y"]);

/** Từ tiếng Anh / viết tắt kỹ thuật phổ biến tại DUT — luôn được bảo vệ khỏi bộ sửa tiếng Việt */
export const TECH_WHITELIST = new Set([
  "web", "pbl", "pbl1", "pbl2", "pbl3", "pbl4", "pbl5", "pbl6", "pbl7",
  "python", "java", "net", ".net", "ai", "ml", "dl", "nlp", "cv", "iot",
  "sql", "nosql", "linux", "unix", "cloud", "docker", "api", "uml", "oop",
  "dsa", "dbms", "os", "ui", "ux", "git", "html", "css", "js", "ts", "php",
  "react", "node", "nodejs", "nextjs", "flutter", "android", "ios", "mobile",
  "devops", "agile", "scrum", "cntt", "gdtc", "gdqp", "th", "tn", "da", "gk",
  "ck", "bt", "qt", "clc", "tc", "sv", "dut", "online", "data", "deep",
  "learning", "machine", "vision", "big", "embedded", "system", "network",
  "security", "software", "project", "english", "japanese", "c++", "c#", "td",
  "cl",
]);

/** Bỏ dấu thanh điệu (sắc/huyền/hỏi/ngã/nặng), giữ nguyên nguyên âm mũ/móc (ă, â, ê, ô, ơ, ư, đ) */
export function stripToneOnly(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300\u0301\u0303\u0309\u0323]/g, "")
    .normalize("NFC");
}

/** Bỏ toàn bộ dấu tiếng Việt về ASCII cơ bản để so khớp nhanh */
export function stripAllDiacritics(text: string): string {
  return text
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC");
}

/**
 * Kiểm tra 1 âm tiết có tuân thủ cấu trúc âm đầu + vần + âm cuối của tiếng Việt hay không.
 * VD: "khoa" → true, "khos" → false (không có âm cuối -s trong tiếng Việt).
 */
export function isValidVietnameseSyllable(rawWord: string): boolean {
  // Một âm tiết tiếng Việt chuẩn không bao giờ có quá 1 dấu thanh điệu (VD: "lýánh" có 2 dấu sắc → không hợp lệ)
  const toneMatches = rawWord
    .normalize("NFD")
    .match(/[\u0300\u0301\u0303\u0309\u0323]/g);
  if (toneMatches && toneMatches.length > 1) return false;

  const lower = stripToneOnly(rawWord.toLowerCase());
  if (!lower || lower.length > 7) return false;
  if (!/^[a-zđăâêôơư]+$/.test(lower)) return false;

  // Tách phần nguyên âm liên tiếp ở giữa
  let vStart = -1;
  let vEnd = -1;
  for (let i = 0; i < lower.length; i++) {
    // Trường hợp đặc biệt "qu" và "gi" (u/i đi cùng âm đầu khi sau đó còn nguyên âm)
    if (i === 1 && lower[0] === "q" && lower[1] === "u" && lower.length > 2) {
      continue;
    }
    if (
      i === 1 &&
      lower[0] === "g" &&
      lower[1] === "i" &&
      lower.length > 2 &&
      VOWELS.has(lower[2])
    ) {
      continue;
    }

    if (VOWELS.has(lower[i])) {
      if (vStart === -1) vStart = i;
      vEnd = i;
    } else if (vStart !== -1) {
      break;
    }
  }

  if (vStart === -1) return false;

  const onset = lower.slice(0, vStart);
  const nucleus = lower.slice(vStart, vEnd + 1);
  const coda = lower.slice(vEnd + 1);

  if (!VALID_ONSETS.has(onset)) return false;
  if (!VALID_CODAS.has(coda)) return false;
  if (nucleus.length === 0 || nucleus.length > 3) return false;

  // Không có nguyên âm giống hệt nhau đứng cạnh nhau trong tiếng Việt (trừ 'oo' như 'boong')
  if (nucleus.length === 2 && nucleus[0] === nucleus[1] && nucleus !== "oo") {
    return false;
  }

  return true;
}

/**
 * Nhận diện token rác do OCR sinh ra ở viền ô/kẻ bảng:
 * VD: "—_m", "—¬", "¬", "s-", "`", "mm", "I\"", "‹"
 */
export function isOcrNoiseToken(token: string): boolean {
  const t = token.trim();
  if (!t) return true;
  // Chỉ gồm ký tự ký hiệu/gạch/dấu câu lạ (trừ "&" và "+" hợp lệ trong tên môn)
  if (/^[\s`'"~_—–\-¬|¦│‹›«».,;:!?*#@^\\\/]+$/.test(t)) return true;
  // Dạng nhiễu trộn gạch ngang + 1 chữ cái: "—_m", "s-", "-_-"
  if (/^[—–\-_¬]+[a-zA-Z]$/.test(t) || /^[a-zA-Z][—–\-_¬]+$/.test(t)) return true;
  // Dạng lặp phụ âm vô nghĩa như "mm", "nn", "rr" (không có nguyên âm và không thuộc whitelist)
  if (
    /^[bcdfghjklmnpqrstvwxz]{2,3}$/i.test(t) &&
    !TECH_WHITELIST.has(t.toLowerCase())
  ) {
    return true;
  }
  return false;
}

/**
 * Tách 2–3 âm tiết tiếng Việt bị dính liền nhau sau OCR (VD: "lýánh" → ["lý", "ánh"], "Xửlýánh" → ["Xử", "lý", "ánh"]).
 */
export function splitGluedVietnameseWord(
  word: string,
  syllableSet: Set<string>,
  depth = 0,
): string[] | null {
  const lower = word.toLowerCase();
  if (depth > 2 || lower.length < 4 || lower.length > 16) return null;
  if (syllableSet.has(lower) || TECH_WHITELIST.has(lower)) return null;

  for (let i = 2; i <= lower.length - 2; i++) {
    const left = lower.slice(0, i);
    const right = lower.slice(i);
    const leftOk = syllableSet.has(left) || isValidVietnameseSyllable(left);
    if (!leftOk) continue;

    if (syllableSet.has(right) || isValidVietnameseSyllable(right)) {
      return [word.slice(0, i), word.slice(i)];
    }
    const rightSplit = splitGluedVietnameseWord(
      word.slice(i),
      syllableSet,
      depth + 1,
    );
    if (rightSplit) {
      return [word.slice(0, i), ...rightSplit];
    }
  }
  return null;
}

/** Bảo toàn kiểu viết hoa (Title Case / UPPERCASE / lowercase) khi thay từ */
export function matchCasing(source: string, replacement: string): string {
  if (!source) return replacement;
  if (source === source.toUpperCase() && source !== source.toLowerCase()) {
    return replacement.toUpperCase();
  }
  if (source[0] === source[0].toUpperCase() && source[0] !== source[0].toLowerCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}
