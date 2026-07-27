import Papa from "papaparse";
import type { Course, ScheduleSlot } from "./types";
import { assignColors } from "./constants";

/** Pattern mã lớp học phần, ví dụ: "1020413.2610.23.16", "1023920.2610.23.16C" */
const CODE_PATTERN = "\\d{6,8}\\.\\d{2,4}\\.\\d{2}\\.\\d{2}[A-Za-z]?";

/** Dòng bắt đầu 1 môn học: "<TT>\t<Mã LHP>\t..." */
const ROW_START_REGEX = new RegExp(`^(\\d+)\\t(${CODE_PATTERN})\\t?`);

/**
 * Bóc tách thông tin lịch học từ chuỗi "Thời khóa biểu".
 *
 * Hỗ trợ các định dạng:
 * - "Thứ 2: 3-4,E2.404"
 * - "Thứ 4: 6-8,C1.201"
 * - Nhiều buổi cách nhau bằng dấu `;`: "Thứ 3: 9-10,C128; Thứ 5: 9-10,C128"
 */
function parseScheduleString(scheduleStr: string): ScheduleSlot[] {
  if (!scheduleStr?.trim()) return [];

  const slots: ScheduleSlot[] = [];
  // Regex lấy thông tin từng buổi học
  const schedRegex = /Thứ\s*(\d+):\s*(\d+)-(\d+),\s*([^\s;]+)/g;
  let match: RegExpExecArray | null;

  while ((match = schedRegex.exec(scheduleStr)) !== null) {
    slots.push({
      day: parseInt(match[1], 10),
      startPeriod: parseInt(match[2], 10),
      endPeriod: parseInt(match[3], 10),
      room: match[4],
    });
  }

  return slots;
}

/**
 * Gom các dòng thô thành từng "block" theo mã lớp học phần.
 *
 * Trang ĐKHP khi copy ra thường bị ngắt dòng giữa cột "Mã LHP" và "Tên LHP"
 * (do ô "Tên LHP" xuống dòng), nên 1 môn học có thể chiếm 1 hoặc nhiều dòng
 * vật lý. Vì vậy không thể dựa vào số dòng cố định (ví dụ luôn 3 dòng/môn) —
 * mã LHP mới là mốc đáng tin cậy để xác định ranh giới giữa các môn.
 */
function groupIntoBlocks(dataLines: string[]): string[][] {
  const blocks: string[][] = [];

  for (const line of dataLines) {
    if (ROW_START_REGEX.test(line)) {
      blocks.push([line]);
    } else if (blocks.length > 0) {
      blocks[blocks.length - 1].push(line);
    }
    // Dòng không khớp và chưa có block nào phía trước → bỏ qua (rác/đầu file).
  }

  return blocks;
}

/**
 * Parse 1 block (1 môn học) thành đối tượng Course.
 *
 * Dùng papaparse để tách các cột theo tab thay vì String.split() thủ công,
 * vì papaparse xử lý các trường hợp biên (trường trống liên tiếp, ...) đúng chuẩn.
 */
function parseCourseBlock(blockLines: string[]): Course | null {
  const [firstLine, ...restLines] = blockLines;
  const match = firstLine.match(ROW_START_REGEX);
  if (!match) return null;

  const tt = parseInt(match[1], 10);
  const code = match[2];
  const restOfFirstLine = firstLine.slice(match[0].length);

  // Ghép phần còn lại của dòng đầu + các dòng tràn (nếu tên môn bị xuống dòng)
  // thành 1 dòng TSV duy nhất: {Tên LHP}\t{T.Chỉ}\t{Giảng viên}\t{TKB}\t...
  const tsvRest =
    restLines.length > 0
      ? `${restOfFirstLine}${restLines.slice(0, -1).join(" ")}\t${restLines[restLines.length - 1]}`
      : restOfFirstLine;

  const parsed = Papa.parse<string[]>(tsvRest, {
    delimiter: "\t",
    skipEmptyLines: false,
  });
  const values = parsed.data[0] ?? [];

  const name = (values[0] ?? "").trim();
  const credits = parseInt(values[1], 10) || 0;
  const lecturer = (values[2] ?? "").trim();
  const scheduleStr = values[3] ?? "";

  return {
    id: isNaN(tt) ? -1 : tt,
    code,
    name,
    credits,
    lecturer,
    schedules: parseScheduleString(scheduleStr),
    color: "", // sẽ gán sau
  };
}

/**
 * Parse dữ liệu thô từ trang ĐKHP thành danh sách môn học.
 *
 * Dùng mã lớp học phần làm mốc để tách từng môn (mỗi mã LHP chỉ xuất hiện
 * đúng 1 lần), thay vì đoán định dạng theo số dòng — cách này chịu được cả
 * trường hợp tên môn nằm cùng dòng với mã LHP hoặc bị xuống dòng riêng.
 */
export function parseScheduleText(text: string): Course[] {
  if (!text?.trim()) return [];

  // Bỏ dòng header (dòng đầu tiên luôn là tiêu đề cột) và dòng rỗng.
  const dataLines = text.split("\n").slice(1).filter((l) => l.length > 0);

  const blocks = groupIntoBlocks(dataLines);
  const courses = blocks
    .map(parseCourseBlock)
    .filter((c): c is Course => c !== null);

  return assignColors(courses);
}
