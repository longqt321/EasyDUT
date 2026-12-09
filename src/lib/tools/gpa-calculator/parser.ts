import Papa from "papaparse";
import {
  isNonGpaCourse,
  isValidLetterGrade,
  letterToScore4,
  score10ToLetter,
} from "./engine";
import type {
  GpaSubject,
  LetterGrade,
  ParseGradesResult,
} from "./types";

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

function normalizeNameKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function getCourseDedupKey(subject: Pick<GpaSubject, "code" | "name">): string {
  if (subject.code) {
    const base = subject.code.split(".")[0]?.trim();
    if (base) return `code:${base.toLowerCase()}`;
  }
  return `name:${normalizeNameKey(subject.name)}`;
}

/**
 * Kiểm tra 2 bản ghi là "trùng do chụp nhiều ảnh gối lên nhau" hay là "học lại / cải thiện thật".
 * - Cùng Mã LHP đầy đủ (có chứa kỳ+nhóm, VD 1020252.2520.23.99) → chắc chắn trùng ảnh.
 * - Cùng tên + số TC + điểm chữ + điểm 10 (và cùng học kỳ nếu có) → trùng ảnh.
 * - Khác học kỳ hoặc khác điểm → học lại / cải thiện thật!
 */
function isSameScreenshotDuplicate(a: GpaSubject, b: GpaSubject): boolean {
  if (
    a.code &&
    b.code &&
    a.code.includes(".") &&
    b.code.includes(".") &&
    a.code.toLowerCase() === b.code.toLowerCase()
  ) {
    return true;
  }

  const sameCore =
    normalizeNameKey(a.name) === normalizeNameKey(b.name) &&
    a.credits === b.credits &&
    a.letter === b.letter &&
    a.score10 === b.score10;

  if (!sameCore) return false;
  if (a.semester && b.semester && a.semester !== b.semester) return false;
  return true;
}

/**
 * Gộp danh sách môn mới vào danh sách môn hiện có (dùng khi chụp nhiều ảnh hoặc bấm "Gộp thêm"):
 * - Tự bỏ qua các dòng trùng do ảnh chụp chồng lấn (`skippedDuplicates`, KHÔNG đánh dấu học lại).
 * - Tự nhận diện môn học lại / cải thiện (`mergedRetakes`, giữ điểm cao nhất và bật `isRetake: true`).
 */
export function mergeGradeSubjects(
  existing: GpaSubject[],
  incoming: GpaSubject[],
): {
  subjects: GpaSubject[];
  addedCount: number;
  skippedDuplicates: number;
  mergedRetakes: number;
} {
  const map = new Map<string, GpaSubject>();
  for (const s of existing) {
    map.set(getCourseDedupKey(s), s);
  }

  let addedCount = 0;
  let skippedDuplicates = 0;
  let mergedRetakes = 0;

  for (const candidate of incoming) {
    const key = getCourseDedupKey(candidate);
    const prev = map.get(key);

    if (!prev) {
      map.set(key, candidate);
      addedCount++;
      continue;
    }

    if (isSameScreenshotDuplicate(prev, candidate)) {
      skippedDuplicates++;
      continue;
    }

    // Nếu bản cũ là "Đang học (dự kiến)" và bản mới đã có điểm thật → nâng cấp lên điểm thật, KHÔNG tính học lại
    if (prev.isProjected && !candidate.isProjected) {
      map.set(key, { ...candidate, id: prev.id, isProjected: false });
      continue;
    }
    // Ngược lại nếu bản cũ đã có điểm thật và bản mới là dự kiến cùng kỳ → bỏ qua
    if (!prev.isProjected && candidate.isProjected) {
      skippedDuplicates++;
      continue;
    }

    // Học lại / học cải thiện thật: giữ điểm cao nhất và đánh dấu isRetake = true (tính vào quỹ 5%)
    mergedRetakes++;
    const prevRank = letterToScore4(prev.letter) * 100 + (prev.score10 ?? 0);
    const candRank =
      letterToScore4(candidate.letter) * 100 + (candidate.score10 ?? 0);
    const winner = candRank >= prevRank ? candidate : prev;
    map.set(key, {
      ...winner,
      id: prev.id,
      isRetake: true,
    });
  }

  return {
    subjects: Array.from(map.values()),
    addedCount,
    skippedDuplicates,
    mergedRetakes,
  };
}

function tryParseDutPortalRow(
  cells: string[],
):
  | {
      kind: "graded";
      semester?: string;
      code: string;
      name: string;
      credits: number;
      score10: number | null;
      letter: LetterGrade;
    }
  | {
      kind: "in_progress";
      semester?: string;
      code: string;
      name: string;
      credits: number;
    }
  | { kind: "skip" }
  | null {
  const codeIdx = cells.findIndex((c) => DUT_CLASS_CODE_PATTERN.test(c));
  const semIdx = cells.findIndex((c) => SEMESTER_PATTERN.test(c));
  if (codeIdx === -1 && semIdx === -1) return null;

  const semester = semIdx !== -1 ? cells[semIdx] : undefined;
  const actualCodeIdx = codeIdx !== -1 ? codeIdx : semIdx + 2;
  const code = cells[actualCodeIdx] ?? "";
  const name = cells[actualCodeIdx + 1] ?? "";
  const credits = parseNumber(cells[actualCodeIdx + 2] ?? "");

  if (!name || credits === null) return null;

  const tail = cells.slice(actualCodeIdx + 4);
  let letterIdx = -1;
  for (let i = tail.length - 1; i >= 0; i--) {
    if (isValidLetterGrade(tail[i])) {
      letterIdx = i;
      break;
    }
  }

  if (credits <= 0) {
    return { kind: "skip" };
  }

  if (letterIdx === -1) {
    return { kind: "in_progress", semester, code, name, credits };
  }

  const letter = tail[letterIdx].toUpperCase() as LetterGrade;
  const cand2 = letterIdx >= 2 ? parseNumber(tail[letterIdx - 2] ?? "") : null;
  const cand1 = letterIdx >= 1 ? parseNumber(tail[letterIdx - 1] ?? "") : null;

  let score10: number | null = null;
  if (cand2 !== null && cand2 >= 0 && cand2 <= 10) {
    score10 = cand2;
  } else if (cand1 !== null && cand1 >= 0 && cand1 <= 10) {
    score10 = cand1;
  }

  return { kind: "graded", semester, code, name, credits, score10, letter };
}

/**
 * Parse dữ liệu bảng điểm dán từ sv.dut.udn.vn (đầy đủ 18+ cột) hoặc Excel/Sheets / OCR ảnh.
 * - Tách riêng môn đã có điểm (`subjects`) và môn đang học chưa có điểm (`inProgress` cho What-If).
 * - Phân biệt trùng ảnh (`skippedDuplicates`) vs học lại thật (`mergedRetakes` + `isRetake: true`).
 */
export function parseGradesText(text: string): ParseGradesResult {
  if (!text?.trim()) {
    return {
      subjects: [],
      warnings: [],
      skippedDuplicates: 0,
      mergedRetakes: 0,
      projectedCount: 0,
      skippedZeroCredits: 0,
    };
  }

  const normalized = text.replace(/\r\n?/g, "\n");
  const parsed = Papa.parse<string[]>(normalized, {
    delimiter: "\t",
    skipEmptyLines: true,
  });

  const warnings: string[] = [];
  const rawSubjects: GpaSubject[] = [];
  let skippedZeroCredits = 0;
  let seq = 1;

  for (const rawRow of parsed.data) {
    const cells = rawRow.map((c) => c.trim());
    if (cells.every((c) => !c)) continue;
    if (isHeaderRow(cells)) continue;

    // 1. Bảng điểm chính thức sv.dut.udn.vn
    const dutRow = tryParseDutPortalRow(cells);
    if (dutRow) {
      if (dutRow.kind === "skip") {
        skippedZeroCredits++;
        continue;
      }
      if (dutRow.kind === "in_progress") {
        // Gộp thẳng môn đang học kỳ này vào danh sách chung ở trạng thái dự kiến (mặc định B+)
        rawSubjects.push({
          id: `proj-${seq++}-${Date.now()}`,
          code: dutRow.code,
          semester: dutRow.semester,
          name: dutRow.name,
          credits: dutRow.credits,
          score10: null,
          letter: "B+",
          included: !isNonGpaCourse(dutRow.name),
          isRetake: false,
          isProjected: true,
        });
        continue;
      }

      rawSubjects.push({
        id: `sub-${seq++}-${Date.now()}`,
        code: dutRow.code,
        semester: dutRow.semester,
        name: dutRow.name,
        credits: dutRow.credits,
        score10: dutRow.score10,
        letter: dutRow.letter,
        included: !isNonGpaCourse(dutRow.name),
        isRetake: dutRow.letter === "F",
        isProjected: false,
      });
      continue;
    }

    // 2. Bảng rút gọn (Excel/Sheets hoặc OCR ảnh gọn)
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
      skippedZeroCredits++;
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
      rawSubjects.push({
        id: `proj-${seq++}-${Date.now()}`,
        code,
        name,
        credits,
        score10: null,
        letter: "B+",
        included: !isNonGpaCourse(name),
        isRetake: false,
        isProjected: true,
      });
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

    rawSubjects.push({
      id: `sub-${seq++}-${Date.now()}`,
      code,
      name,
      credits,
      score10,
      letter,
      included: !isNonGpaCourse(name),
      isRetake: letter === "F",
      isProjected: false,
    });
  }

  const merged = mergeGradeSubjects([], rawSubjects);
  const projectedCount = merged.subjects.filter((s) => s.isProjected).length;

  return {
    subjects: merged.subjects,
    warnings,
    skippedDuplicates: merged.skippedDuplicates,
    mergedRetakes: merged.mergedRetakes,
    projectedCount,
    skippedZeroCredits,
  };
}
