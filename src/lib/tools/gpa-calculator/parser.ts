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
4	1020413	Kiểm thử phần mềm	2	9.0	A
5	1020503	An toàn thông tin mạng	3	6.7	C+
6	1020213	Hệ điều hành	3	8.5	A
7	3110011	Giáo dục thể chất 1	1	8.0	B+`;

export const COPY_GRADES_SCRIPT = `(() => {
  const tables = Array.from(document.querySelectorAll('table'));
  const target = tables.find(t => /Tên học phần|Điểm chữ|Số TC/i.test(t.innerText)) || tables.sort((a, b) => b.rows.length - a.rows.length)[0];
  if (!target) return console.error('❌ Không tìm thấy bảng điểm trên trang này.');
  const tsv = Array.from(target.querySelectorAll('thead tr, tbody tr')).map(r => Array.from(r.querySelectorAll('th, td')).map(c => c.innerText.replace(/\\n+/g, ' ').trim()).join('\\t')).join('\\n');
  if (typeof copy === 'function') { copy(tsv); } else { navigator.clipboard.writeText(tsv); }
  console.log('✅ Đã sao chép bảng điểm!');
})();`;

function isHeaderRow(cells: string[]): boolean {
  const joined = cells.join(" ").toLowerCase();
  return (
    joined.includes("tên học phần") ||
    joined.includes("mã học phần") ||
    joined.includes("mã hp") ||
    joined.includes("điểm chữ") ||
    joined.includes("số tc")
  );
}

function parseNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : null;
}

/**
 * Parse dữ liệu bảng điểm dán từ sv.dut.udn.vn hoặc Excel/Sheets (tab-separated).
 * Hỗ trợ:
 * - Bảng điểm đầy đủ: STT | Mã HP | Tên HP | Số TC | ... | Điểm thang 10 | Điểm chữ
 * - Bảng rút gọn: Tên HP | Số TC | Điểm (hệ 10 hoặc điểm chữ)
 * Tự động gộp môn học cải thiện (giữ điểm cao nhất theo Mã HP hoặc Tên HP).
 */
export function parseGradesText(text: string): ParseGradesResult {
  if (!text?.trim()) {
    return { subjects: [], warnings: [], mergedRetakes: 0 };
  }

  const normalized = text.replace(/\r\n?/g, "\n");
  const parsed = Papa.parse<string[]>(normalized, {
    delimiter: "\t",
    skipEmptyLines: true,
  });

  const warnings: string[] = [];
  const dedupMap = new Map<string, GpaSubject>();
  let mergedRetakes = 0;
  let seq = 1;

  for (const rawRow of parsed.data) {
    const cells = rawRow.map((c) => c.trim());
    if (cells.every((c) => !c)) continue;
    if (isHeaderRow(cells)) continue;

    // Loại bỏ cột STT đầu dòng nếu có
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

    // Kiểm tra cột đầu có phải Mã HP (chữ/số/dấu chấm, không có khoảng trắng)
    if (
      /^[A-Za-z0-9._-]{4,20}$/.test(cols[0]) &&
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
    if (!name || credits === null || credits <= 0 || credits > 15) {
      warnings.push(`Không đọc được tên môn hoặc số tín chỉ: "${rawRow.join(" | ")}"`);
      continue;
    }

    // Quét các cột phía sau để tìm điểm chữ và điểm thang 10 (ưu tiên điểm tổng kết ở cuối dòng)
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
        // Nếu đã gặp điểm chữ ở cuối và số đứng trước nó <= 4.0, có thể đó là điểm hệ 4
        // Kiểm tra xem còn số khác lớn hơn trong khoảng 0..10 không
        score10 = num;
      }
    }

    if (!letter && score10 !== null) {
      letter = score10ToLetter(score10);
    }

    if (!letter) {
      warnings.push(`Môn "${name}" chưa có điểm hợp lệ — đã bỏ qua.`);
      continue;
    }

    // Nếu score10 trùng với điểm hệ 4 của letter (do bảng có cột Hệ 4 đứng sát Hệ chữ) và có số khác khớp hơn:
    if (score10 !== null && score10ToLetter(score10) !== letter) {
      // Thử tìm lại 1 số trong restCols mà quy đổi khớp với letter
      const matching10 = restCols
        .map(parseNumber)
        .find((n) => n !== null && n >= 0 && n <= 10 && score10ToLetter(n) === letter);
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

    const dedupKey = (code || name).toLowerCase();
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
  };
}
