import Papa from "papaparse";
import type {
  Course,
  ParseScheduleResult,
  ParseWarning,
  ScheduleSlot,
} from "./types";
import { assignColors } from "./constants";

/** Pattern mã lớp học phần DUT: ví dụ "1020413.2610.23.16", "1023920.2610.23.16C", "1020413.2610.23.Nh1" */
const CODE_PATTERN = "\\d{5,9}(?:\\.[A-Za-z0-9]{1,6}){2,4}";

/** Dòng bắt đầu môn học có STT (hỗ trợ cả "1." sau OCR): "<TT>\t<Mã LHP>..." */
const ROW_WITH_TT_REGEX = new RegExp(`^\\s*(\\d+)\\.?\\t(${CODE_PATTERN})(?:\\t|$)`);

/** Dòng bắt đầu môn học KHÔNG có STT (người dùng bỏ qua cột TT): "<Mã LHP>\t..." */
const ROW_WITHOUT_TT_REGEX = new RegExp(`^\\s*(${CODE_PATTERN})(?:\\t|$)`);

/** Nhận diện dòng tiêu đề bảng ĐKHP */
function isHeaderLine(line: string): boolean {
  const lower = line.toLowerCase();
  return (
    (lower.includes("mã lớp học phần") ||
      lower.includes("tên lớp học phần") ||
      lower.includes("thời khóa biểu")) &&
    !ROW_WITH_TT_REGEX.test(line) &&
    !ROW_WITHOUT_TT_REGEX.test(line)
  );
}

/**
 * Bung chuỗi tuần học thành mảng số tuần duy nhất đã sắp xếp.
 * Hỗ trợ: "1-16", "2-8, 10-16", "1-5;7-12", "3,5,7".
 */
export function parseWeeksString(weeksStr: string): number[] {
  if (!weeksStr?.trim()) return [];
  const weekSet = new Set<number>();
  const parts = weeksStr.split(/[,;]+/);

  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;

    const rangeMatch = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const start = parseInt(rangeMatch[1], 10);
      const end = parseInt(rangeMatch[2], 10);
      if (start >= 1 && end >= start && end <= 52) {
        for (let w = start; w <= end; w++) {
          weekSet.add(w);
        }
      }
      continue;
    }

    const singleMatch = part.match(/^(\d+)$/);
    if (singleMatch) {
      const w = parseInt(singleMatch[1], 10);
      if (w >= 1 && w <= 52) weekSet.add(w);
    }
  }

  return Array.from(weekSet).sort((a, b) => a - b);
}

/**
 * Bóc tách thông tin các buổi học từ chuỗi "Thời khóa biểu".
 *
 * Hỗ trợ:
 * - "Thứ 2: 3-4,E2.404"
 * - "Thứ 4: 6-8, Khu C" (phòng có khoảng trắng)
 * - "Chủ nhật: 1-3,C1.201" hoặc "CN: 1-3,Online"
 * - Nhiều buổi cách nhau bằng `;`: "Thứ 3: 9-10,C128; Thứ 5: 9-10,C128"
 */
export function parseScheduleString(scheduleStr: string): ScheduleSlot[] {
  if (!scheduleStr?.trim()) return [];

  const slots: ScheduleSlot[] = [];
  const segments = scheduleStr.split(";");

  for (const segment of segments) {
    const cleaned = segment.trim();
    if (!cleaned) continue;

    const match = cleaned.match(
      /^(?:Thứ\s*([2-7])|(Chủ\s*nhật|CN))\s*:\s*(\d+)\s*-\s*(\d+)\s*,\s*(.+)$/i,
    );
    if (!match) continue;

    const day = match[2] ? 8 : parseInt(match[1], 10);
    const startPeriod = parseInt(match[3], 10);
    const endPeriod = parseInt(match[4], 10);
    const room = match[5].trim();

    if (
      day >= 2 &&
      day <= 8 &&
      startPeriod >= 1 &&
      endPeriod >= startPeriod &&
      endPeriod <= 14 &&
      room.length > 0
    ) {
      slots.push({ day, startPeriod, endPeriod, room });
    }
  }

  return slots;
}

function matchCourseStart(
  line: string,
): { tt: number | null; code: string; rest: string } | null {
  const withTt = line.match(ROW_WITH_TT_REGEX);
  if (withTt) {
    return {
      tt: parseInt(withTt[1], 10),
      code: withTt[2],
      rest: line.slice(withTt[0].length),
    };
  }
  const withoutTt = line.match(ROW_WITHOUT_TT_REGEX);
  if (withoutTt) {
    return {
      tt: null,
      code: withoutTt[1],
      rest: line.slice(withoutTt[0].length),
    };
  }
  return null;
}

/**
 * Tìm cột trạng thái đăng ký từ các cột còn lại (vị trí có thể lệch tùy năm/cổng SV).
 */
function extractStatus(values: string[]): string {
  for (let i = 5; i < values.length; i++) {
    const val = (values[i] ?? "").trim();
    if (!val) continue;
    if (
      /thành công|dự bị|chờ|đã hủy|hủy đk|không thành công|đăng ký/i.test(val)
    ) {
      return val;
    }
  }
  return "";
}

function parseCourseBlock(
  blockLines: string[],
  fallbackId: number,
  warnings: ParseWarning[],
): Course | null {
  const [firstLine, ...restLines] = blockLines;
  const header = matchCourseStart(firstLine);
  if (!header) return null;

  let tsvRest: string;
  if (restLines.length === 0) {
    tsvRest = header.rest;
  } else {
    // Tìm dòng chứa các cột TSV tiếp theo (bắt đầu bằng số tín chỉ hoặc có nhiều tab)
    const tabLineIdx = restLines.findIndex((l) => l.includes("\t"));
    if (tabLineIdx === -1) {
      // Không có dòng nào chứa tab → nối toàn bộ làm tên môn
      tsvRest = [header.rest, ...restLines].filter(Boolean).join(" ").trim();
    } else {
      const nameParts = [
        header.rest.trim(),
        ...restLines.slice(0, tabLineIdx).map((l) => l.trim()),
      ].filter(Boolean);
      const trailing = restLines.slice(tabLineIdx).join(" ");
      tsvRest =
        nameParts.length > 0 ? `${nameParts.join(" ")}\t${trailing}` : trailing;
    }
  }

  const parsed = Papa.parse<string[]>(tsvRest, {
    delimiter: "\t",
    skipEmptyLines: false,
  });
  const values = parsed.data[0] ?? [];

  const name = (values[0] ?? "").trim();
  const creditsRaw = (values[1] ?? "").trim();
  const credits = Number.isFinite(parseFloat(creditsRaw))
    ? parseFloat(creditsRaw)
    : 0;
  let lecturer = (values[2] ?? "").trim();
  let scheduleStr = (values[3] ?? "").trim();
  let weeksRaw = (values[4] ?? "").trim();
  const status = extractStatus(values);

  if (!name) {
    warnings.push({
      message: `Mã LHP ${header.code} thiếu tên môn học — hãy kiểm tra lại dữ liệu dán.`,
      raw: firstLine,
    });
  }

  let schedules = parseScheduleString(scheduleStr);

  // Fallback chịu lệch cột (thường gặp khi OCR chèn thêm tab trong tên giảng viên):
  // Quét phần còn lại của dòng để tìm đúng cụm "Thứ X: Y-Z,Phòng" và cột tuần học.
  if (schedules.length === 0) {
    const tailJoined = values.slice(2).join("\t");
    const schedMatch = tailJoined.match(
      /((?:Thứ\s*[2-7]|Chủ\s*nhật|CN)\s*:\s*\d+\s*-\s*\d+\s*,\s*[^;\t]+(?:\s*;\s*(?:Thứ\s*[2-7]|Chủ\s*nhật|CN)\s*:\s*\d+\s*-\s*\d+\s*,\s*[^;\t]+)*)/i,
    );
    if (schedMatch) {
      const recovered = parseScheduleString(schedMatch[1]);
      if (recovered.length > 0) {
        scheduleStr = schedMatch[1].trim();
        schedules = recovered;

        const beforeSched = tailJoined
          .slice(0, schedMatch.index ?? 0)
          .replace(/\t+/g, " ")
          .trim();
        if (beforeSched) {
          lecturer = beforeSched;
        }

        const afterSched = tailJoined
          .slice((schedMatch.index ?? 0) + schedMatch[0].length)
          .trim();
        const weeksMatch = afterSched.match(
          /\b(\d{1,2}\s*-\s*\d{1,2}(?:\s*[;,]\s*\d{1,2}\s*-\s*\d{1,2})*)\b/,
        );
        if (weeksMatch) {
          weeksRaw = weeksMatch[1].trim();
        }
      }
    }
  }

  if (scheduleStr && schedules.length === 0) {
    warnings.push({
      message: `Không đọc được lịch học "${scheduleStr}" của môn ${name || header.code}.`,
      raw: scheduleStr,
    });
  }

  return {
    id: header.tt ?? fallbackId,
    code: header.code,
    name: name || header.code,
    credits,
    lecturer,
    schedules,
    weeks: parseWeeksString(weeksRaw),
    weeksRaw,
    status,
    color: "",
  };
}

/**
 * Parse dữ liệu thô từ trang ĐKHP DUT thành danh sách môn học + cảnh báo chi tiết.
 * Chịu được: có/không có header, xuống dòng Windows (\r\n), có/không có cột TT, tên môn bị ngắt nhiều dòng.
 */
export function parseScheduleText(text: string): ParseScheduleResult {
  if (!text?.trim()) {
    return { courses: [], warnings: [], skippedLines: 0 };
  }

  const normalized = text.replace(/\r\n?/g, "\n");
  const lines = normalized
    .split("\n")
    .map((l) => l.replace(/\s+$/, ""))
    .filter((l) => l.trim().length > 0);

  const blocks: string[][] = [];
  let skippedLines = 0;

  for (const line of lines) {
    if (isHeaderLine(line)) {
      continue;
    }
    if (matchCourseStart(line)) {
      blocks.push([line]);
    } else if (blocks.length > 0) {
      blocks[blocks.length - 1].push(line);
    } else {
      skippedLines++;
    }
  }

  const warnings: ParseWarning[] = [];
  const courses: Course[] = [];

  blocks.forEach((block, idx) => {
    const course = parseCourseBlock(block, idx + 1, warnings);
    if (course) {
      courses.push(course);
    }
  });

  if (courses.length === 0 && lines.length > 0) {
    warnings.push({
      message:
        "Không tìm thấy mã lớp học phần DUT hợp lệ. Hãy chắc chắn bạn đã copy từ bảng kết quả ĐKHP.",
    });
  }

  return {
    courses: assignColors(courses),
    warnings,
    skippedLines,
  };
}
