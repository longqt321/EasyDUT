import {
  ACADEMIC_BIGRAMS,
  VIETNAMESE_SURNAMES,
  VIETNAMESE_SYLLABLES,
  weightedOcrDistance,
} from "./vietnamese-lexicon";
import {
  TECH_WHITELIST,
  isOcrNoiseToken,
  isValidVietnameseSyllable,
  matchCasing,
  splitGluedVietnameseWord,
} from "./vietnamese-phonotactics";

/**
 * Tìm ứng viên tốt nhất trong tập từ điển với khoảng cách thị giác <= maxDist.
 */
function findClosestInSet(
  word: string,
  dict: Set<string>,
  maxDist: number,
): string | null {
  const lower = word.toLowerCase();
  if (dict.has(lower)) return null;

  let bestWord: string | null = null;
  let bestDist = maxDist + 0.001;

  for (const cand of dict) {
    if (Math.abs(cand.length - lower.length) > 1) continue;
    const d = weightedOcrDistance(lower, cand);
    if (d < bestDist) {
      bestDist = d;
      bestWord = cand;
    }
  }

  return bestWord;
}

/**
 * Tầng 3: Sửa lỗi ngữ cảnh theo thống kê Bigram học thuật (real-word errors).
 * VD: "chuyện ngành" → "chuyên ngành", "lý ánh" → "lý ảnh".
 */
function applyBigramRescoring(tokens: string[]): string[] {
  const out = [...tokens];

  for (let i = 0; i < out.length - 1; i++) {
    const w1 = out[i].toLowerCase();
    const w2 = out[i + 1].toLowerCase();

    if (ACADEMIC_BIGRAMS.has(`${w1} ${w2}`)) continue;
    if (TECH_WHITELIST.has(w1) && TECH_WHITELIST.has(w2)) continue;

    // Kiểm tra xem chỉ cần sửa 1 lỗi nhỏ (khoảng cách <= 0.45) ở w1 hoặc w2 có tạo thành bigram học thuật không
    let bestCandidate: { idx: number; replacement: string; dist: number } | null =
      null;

    for (const bg of ACADEMIC_BIGRAMS) {
      const [b1, b2] = bg.split(" ");
      if (b1 === w1 && !TECH_WHITELIST.has(w2)) {
        const d = weightedOcrDistance(w2, b2);
        if (d > 0 && d <= 0.45 && (!bestCandidate || d < bestCandidate.dist)) {
          bestCandidate = { idx: i + 1, replacement: b2, dist: d };
        }
      } else if (b2 === w2 && !TECH_WHITELIST.has(w1)) {
        const d = weightedOcrDistance(w1, b1);
        if (d > 0 && d <= 0.45 && (!bestCandidate || d < bestCandidate.dist)) {
          bestCandidate = { idx: i, replacement: b1, dist: d };
        }
      }
    }

    if (bestCandidate) {
      out[bestCandidate.idx] = matchCasing(
        out[bestCandidate.idx],
        bestCandidate.replacement,
      );
    }
  }

  return out;
}

/**
 * Sửa lỗi 3 tầng cho cột Tên lớp học phần / Tên học phần:
 * - Tầng 1: Xóa token rác OCR & tách từ dính âm tiết ("lýánh" → "lý ánh").
 * - Tầng 2: Sửa âm tiết vi phạm luật tiếng Việt bằng Weighted OCR Edit Distance ("Khos" → "Khoa").
 * - Tầng 3: Sửa lỗi sai dấu theo ngữ cảnh Bigram học thuật ("chuyện ngành" → "chuyên ngành", "lý ánh" → "lý ảnh").
 * Bảo vệ tuyệt đối số, ký hiệu (:, (, ), &), và thuật ngữ tiếng Anh/viết tắt (Web, PBL, Java, .NET...).
 */
export function correctVietnameseCourseName(raw: string): string {
  if (!raw?.trim()) return raw;

  const rawTokens = raw.trim().split(/\s+/);
  const stage1: string[] = [];

  for (const tok of rawTokens) {
    // Bỏ dấu nháy/backtick lạc ở rìa token
    const cleaned = tok.replace(/^[`'"‹›«»¬]+|[`'"‹›«»¬]+$/g, "");
    if (!cleaned || isOcrNoiseToken(cleaned)) continue;

    // Giữ nguyên số, thuật ngữ kỹ thuật, hoặc từ có chứa ký tự đặc biệt (VD: ".NET", "C++", "7:", "(CNTT)")
    if (
      /\d/.test(cleaned) ||
      TECH_WHITELIST.has(cleaned.toLowerCase()) ||
      /[()&.:+\/]/.test(cleaned)
    ) {
      stage1.push(cleaned);
      continue;
    }

    // Tách chữ bị dính liền 2–3 âm tiết (VD: "lýánh" → "lý", "ánh", "Xửlýánh" → "Xử", "lý", "ánh")
    const split = splitGluedVietnameseWord(cleaned, VIETNAMESE_SYLLABLES);
    if (split) {
      stage1.push(...split);
      continue;
    }

    // Tầng 2: Nếu âm tiết vi phạm cấu trúc tiếng Việt (VD: "Khos") → sửa bằng Weighted Edit Distance
    if (!isValidVietnameseSyllable(cleaned)) {
      const closest = findClosestInSet(cleaned, VIETNAMESE_SYLLABLES, 0.6);
      if (closest) {
        stage1.push(matchCasing(cleaned, closest));
        continue;
      }
    }

    stage1.push(cleaned);
  }

  // Tầng 3: Bigram học thuật sửa lỗi sai dấu/ngữ cảnh
  const stage3 = applyBigramRescoring(stage1);
  return stage3.join(" ").trim();
}

/**
 * Sửa lỗi thận trọng cho cột Giảng viên (Column-Aware):
 * - Chỉ chạy Tầng 1 (lọc ký tự rác OCR như `s-`, `` ` ``, `.`, `¬`)
 * - Sửa nhẹ Họ (từ đầu tiên) nếu bị sai 1 nét sang Họ phổ biến Việt Nam.
 * - KHÔNG can thiệp vào tên đệm / tên riêng để tránh sửa nhầm tên thật.
 */
export function correctVietnameseLecturerName(raw: string): string {
  if (!raw?.trim()) return raw;

  const tokens = raw
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/^[`'".,;‹›«»¬]+|[`'".,;‹›«»¬]+$/g, ""))
    .filter((t) => t.length > 0 && !isOcrNoiseToken(t));

  if (tokens.length === 0) return "";

  const first = tokens[0];
  if (!isValidVietnameseSyllable(first) && !VIETNAMESE_SURNAMES.has(first.toLowerCase())) {
    const fixedSurname = findClosestInSet(first, VIETNAMESE_SURNAMES, 0.5);
    if (fixedSurname) {
      tokens[0] = matchCasing(first, fixedSurname);
    }
  }

  return tokens.join(" ");
}
