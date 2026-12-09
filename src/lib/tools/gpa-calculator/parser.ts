import Papa from "papaparse";
import {
  isNonGpaCourse,
  isValidLetterGrade,
  letterToScore4,
  score10ToLetter,
} from "./engine";
import type { GpaSubject, LetterGrade, ParseGradesResult } from "./types";

export const GPA_SAMPLE_DATA = `STT	Mã HP	Tên học phần	Số TC	Điểm thang 10	Điểm chữ
1	1020113	Cấu trúc dữ liệu và giải thuật	3	8.6	A
2	1020213	Hệ điều hành	3	7.8	B
3	1020313	Cơ sở dữ liệu	3	8.2	B+
4	1020413	Kiểm thử phần mềm	2	9.5	A+
5	1020503	An toàn thông tin mạng	3	6.7	C+
6	1020213	Hệ điều hành	3	8.5	A
7	3110011	Giáo dục thể chất 1	1	8.0	B+`;

export const COPY_GRADES_SCRIPT = `(() => {
  const tables = Array.from(document.querySelectorAll('table'));
  const target = tables.find(t => /Tên lớp học phần|Tên học phần|Điểm chữ|Thang 10|Số TC/i.test(t.innerText)) || tables.sort((a, b) => b.rows.length - a.rows.length)[0];
  if (!target) return console.error('❌ Không tìm thấy bảng điểm trên trang này.');
  const tsv = Array.from(target.querySelectorAll('thead tr, tbody tr')).map(r => Array.from(r.querySelectorAll('th, td')).map(c => c.innerText.replace(/\\n+/g, ' ').trim()).join('\\t')).join('\\n');
  if (typeof copy === 'function') { copy(tsv); } else { navigator.clipboard.writeText(tsv); }
  console.log('✅ Đã sao chép bảng điểm!');
})();`;

const SEMESTER_PATTERN = /^\d+\/\d{4}-\d{4}$/;
const DUT_CLASS_CODE_PATTERN = /^\d{5,9}(?:\.[A-Za-z0-9]{1,6}){2,4}$/;

function isHeaderRow(cells: string[]): boolean {
  const joined = cells.join(" ").toLowerCase();
  return (
    joined.includes("thông tin lớp học phần") ||
    joined.includes("kỳ/ năm học") ||
    joined.includes("kỳ/năm học") ||
    joined.includes("mã lớp học phần") ||
    joined.includes("tên lớp học phần") ||
    joined.includes("tên học phần") ||
    joined.includes("mã học phần") ||
    joined.includes("mã hp") ||
    joined.includes("công thức điểm") ||
    joined.includes("điểm chữ")
  );
}

function parseNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : null;
}

/**
 * Nhận diện cấu trúc bảng điểm chính thức của sv.dut.udn.vn:
 * TT | Kỳ/Năm học | Kỳ phụ | Mã LHP | Tên LHP | Số TC | Công thức | BT | CK | DA | GK | QT | TH | TN | Thang 10 | Thang 4 | Chữ | ...
 */
function tryParseDutPortalRow(
  cells: string[],
): {
  kind: "ok";
  code: string;
  name: string;
  credits: number;
  score10: number | null;
  letter: LetterGrade;
} | { kind: "ungraded" } | null {
  // Tìm vị trí cột Kỳ/Năm học (VD: "2/2025-2026") hoặc cột Mã LHP (VD: "1020252.2520.23.99")
  const codeIdx = cells.findIndex((c) => DUT_CLASS_CODE_PATTERN.test(c));
  const semIdx = cells.findIndex((c) => SEMESTER_PATTERN.test(c));
  if (codeIdx === -1 && semIdx === -1) return null;

  const actualCodeIdx = codeIdx !== -1 ? codeIdx : semIdx + 2;
  const code = cells[actualCodeIdx] ?? "";
  const name = cells[actualCodeIdx + 1] ?? "";
  const credits = parseNumber(cells[actualCodeIdx + 2] ?? "");

  if (!name || credits === null) return null;

  // Các cột điểm chữ/thang 10 nằm phía sau công thức điểm (từ actualCodeIdx + 4 trở đi).
  // Bảng điểm DUT luôn kết thúc phần điểm bằng bộ 3 cột liên tiếp: [Thang 10, Thang 4, Chữ].
  const tail = cells.slice(actualCodeIdx + 4);
  let letterIdx = -1;
  for (let i = tail.length - 1; i >= 0; i--) {
    if (isValidLetterGrade(tail[i])) {
      letterIdx = i;
      break;
    }
  }

  // Nếu chưa có điểm chữ (môn đang học ở kỳ hiện tại hoặc GDTC 0 TC chưa chấm) → bỏ qua nhẹ nhàng
  if (letterIdx === -1) {
    return { kind: "ungraded" };
  }

  const letter = tail[letterIdx].toUpperCase() as LetterGrade;
  // Thang 10 thường đứng trước Chữ 2 ô (cách Thang 4 ở giữa), fallback đứng ngay trước Chữ 1 ô
  const cand2 = letterIdx >= 2 ? parseNumber(tail[letterIdx - 2] ?? "") : null;
  const cand1 = letterIdx >= 1 ? parseNumber(tail[letterIdx - 1] ?? "") : null;

  let score10: number | null = null;
  if (cand2 !== null && cand2 >= 0 && cand2 <= 10) {
    score10 = cand2;
  } else if (cand1 !== null && cand1 >= 0 && cand1 <= 10) {
    score10 = cand1;
  }

  // Bỏ qua các học phần 0 tín chỉ (VD: TH 0TC đã gộp vào môn chính, GDTC 0TC)
  if (credits <= 0) {
    return { kind: "ungraded" };
  }

  return { kind: "ok", code, name, credits, score10, letter };
}

/**
 * Parse dữ liệu bảng điểm dán từ sv.dut.udn.vn (đầy đủ 18+ cột) hoặc Excel/Sheets rút gọn.
 * Tự động bỏ qua các môn đang học chưa có điểm tổng kết / 0 tín chỉ, gộp môn học cải thiện lấy điểm cao nhất.
 */
export function parseGradesText(text: string): ParseGradesResult {
  if (!text?.trim()) {
    return { subjects: [], warnings: [], mergedRetakes: 0, skippedUngraded: 0 };
  }

  const normalized = text.replace(/\r\n?/g, "\n");
  const parsed = Papa.parse<string[]>(normalized, {
    delimiter: "\t",
    skipEmptyLines: true,
  });

  const warnings: string[] = [];
  const dedupMap = new Map<string, GpaSubject>();
  let mergedRetakes = 0;
  let skippedUngraded = 0;
  let seq = 1;

  for (const rawRow of parsed.data) {
    const cells = rawRow.map((c) => c.trim());
    if (cells.every((c) => !c)) continue;
    if (isHeaderRow(cells)) continue;

    // 1. Ưu tiên nhận diện chuẩn bảng điểm sv.dut.udn.vn (có Kỳ/Năm học + Mã LHP)
    const dutRow = tryParseDutPortalRow(cells);
    if (dutRow) {
      if (dutRow.kind === "ungraded") {
        skippedUngraded++;
        continue;
      }

      const candidate: GpaSubject = {
        id: `sub-${seq++}-${Date.now()}`,
        code: dutRow.code,
        name: dutRow.name,
        credits: dutRow.credits,
        score10: dutRow.score10,
        letter: dutRow.letter,
        included: !isNonGpaCourse(dutRow.name),
      };

      // Dùng mã học phần gốc (phần trước dấu chấm đầu tiên) để gộp chính xác môn học cải thiện qua các kỳ
      const baseCode = dutRow.code.split(".")[0] || dutRow.name;
      const dedupKey = baseCode.toLowerCase();
      const existing = dedupMap.get(dedupKey);
      if (existing) {
        mergedRetakes++;
        const existingRank =
          letterToScore4(existing.letter) * 100 + (existing.score10 ?? 0);
        const candidateRank =
          letterToScore4(candidate.letter) * 100 + (candidate.score10 ?? 0);
        if (candidateRank >= existingRank) {
          dedupMap.set(dedupKey, candidate);
        }
      } else {
        dedupMap.set(dedupKey, candidate);
      }
      continue;
    }

    // 2. Fallback cho bảng rút gọn (Excel/Sheets: [STT] | [Mã HP] | Tên HP | Số TC | Điểm)
    let cols = cells;
    if (/^\d+$/.test(cols[0]) && cols.length >= 4) {
      cols = cols.slice(1);
    }

    if (cols.length < 3) {
      warnings.push(`Bỏ qua dòng thiếu cột: "${rawRow.join(" | ")}"`);
      continue;
    }

    let code: string | undefined;
    let name = "";
    let creditsIdx = -1;

    if (
      /^[A-Za-z0-9._-]{4,24}$/.test(cols[0]) &&
      cols.length >= 4 &&
      cols[1].length > 0
    ) {
      code = cols[0];
      name = cols[1];
      creditsIdx = 2;
    } else {
      name = cols[0];
      creditsIdx = 1;
    }

    const credits = parseNumber(cols[creditsIdx] ?? "");
    if (!name || credits === null || credits < 0 || credits > 15) {
      warnings.push(
        `Không đọc được tên môn hoặc số tín chỉ: "${rawRow.join(" | ")}"`,
      );
      continue;
    }

    if (credits === 0) {
      skippedUngraded++;
      continue;
    }

    const restCols = cols.slice(creditsIdx + 1);
    let letter: LetterGrade | null = null;
    let score10: number | null = null;

    for (let i = restCols.length - 1; i >= 0; i--) {
      const val = restCols[i];
      if (!val) continue;
      if (!letter && isValidLetterGrade(val)) {
        letter = val.toUpperCase() as LetterGrade;
        continue;
      }
      const num = parseNumber(val);
      if (score10 === null && num !== null && num >= 0 && num <= 10) {
        score10 = num;
      }
    }

    if (!letter && score10 !== null) {
      letter = score10ToLetter(score10);
    }

    if (!letter) {
      skippedUngraded++;
      continue;
    }

    if (score10 !== null && score10ToLetter(score10) !== letter) {
      const matching10 = restCols
        .map(parseNumber)
        .find(
          (n) =>
            n !== null && n >= 0 && n <= 10 && score10ToLetter(n) === letter,
        );
      if (matching10 !== undefined && matching10 !== null) {
        score10 = matching10;
      }
    }

    const candidate: GpaSubject = {
      id: `sub-${seq++}-${Date.now()}`,
      code,
      name,
      credits,
      score10,
      letter,
      included: !isNonGpaCourse(name),
    };

    const dedupKey = (code ? code.split(".")[0] : name).toLowerCase();
    const existing = dedupMap.get(dedupKey);
    if (existing) {
      mergedRetakes++;
      const existingRank =
        letterToScore4(existing.letter) * 100 + (existing.score10 ?? 0);
      const candidateRank =
        letterToScore4(candidate.letter) * 100 + (candidate.score10 ?? 0);
      if (candidateRank >= existingRank) {
        dedupMap.set(dedupKey, candidate);
      }
    } else {
      dedupMap.set(dedupKey, candidate);
    }
  }

  return {
    subjects: Array.from(dedupMap.values()),
    warnings,
    mergedRetakes,
    skippedUngraded,
  };
}
