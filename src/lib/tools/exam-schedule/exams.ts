import { addMinutes, format, isValid, parse } from "date-fns";
import { z } from "zod";
import type { LocalEvent } from "@/lib/shared/ics";

export const examSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** "YYYY-MM-DD" */
  date: z.iso.date(),
  /** "HH:mm" */
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/),
  room: z.string(),
});

export const storedExamsSchema = z.object({ exams: z.array(examSchema) });

export type Exam = z.infer<typeof examSchema>;

export function sortExams(exams: Exam[]): Exam[] {
  return [...exams].sort((a, b) =>
    `${a.date} ${a.start}`.localeCompare(`${b.date} ${b.start}`),
  );
}

export function examsToEvents(exams: Exam[]): LocalEvent[] {
  return exams.map((e) => ({
    title: `Thi: ${e.name}`,
    date: e.date,
    start: e.start,
    end: e.end,
    location: e.room || undefined,
  }));
}

/** Cổng SV không ghi giờ kết thúc; mặc định 90 phút, người dùng có thể xóa và nhập lại. */
const DEFAULT_EXAM_MINUTES = 90;

const SCHEDULE_RE =
  /Ngày:\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*[,;]?\s*Phòng:\s*(.*?)\s*[,;]?\s*Giờ:\s*(\d{1,2})\s*[h:]\s*(\d{2})/i;

export interface ParseExamsResult {
  exams: Exam[];
  /** Số dòng có mã lớp nhưng chưa có lịch thi */
  unscheduled: number;
}

/**
 * Đọc bảng "Lịch thi" copy từ sv.dut.udn.vn (TSV: TT, mã lớp, tên, nhóm, thi chung,
 * "Ngày: dd/MM/yyyy, Phòng: ..., Giờ: 7h00, Xuất: ...").
 */
export function parseExamText(text: string): ParseExamsResult {
  const exams: Exam[] = [];
  let unscheduled = 0;

  for (const line of text.split(/\r?\n/)) {
    const cells = line.split("\t").map((c) => c.trim());
    const codeIdx = cells.findIndex((c) => /^\d{6,8}\.\d/.test(c));
    if (codeIdx === -1) continue;
    const name = cells.slice(codeIdx + 1).find((c) => c && !SCHEDULE_RE.test(c));
    const m = SCHEDULE_RE.exec(line);
    if (!name) continue;
    if (!m) {
      unscheduled++;
      continue;
    }
    const day = parse(m[1], "d/M/yyyy", new Date());
    if (!isValid(day)) continue;
    const start = new Date(day);
    start.setHours(Number(m[3]), Number(m[4]));
    exams.push({
      id: crypto.randomUUID(),
      name,
      date: format(day, "yyyy-MM-dd"),
      start: format(start, "HH:mm"),
      end: format(addMinutes(start, DEFAULT_EXAM_MINUTES), "HH:mm"),
      room: m[2],
    });
  }
  return { exams, unscheduled };
}
