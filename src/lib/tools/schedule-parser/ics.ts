import { addDays, format, parseISO } from "date-fns";
import { buildIcs, type LocalEvent } from "@/lib/shared/ics";
import { DUT_PERIOD_TIMES } from "./constants";
import type { Course } from "./types";

/**
 * Tạo file .ics từ TKB. `week1Monday` là ngày Thứ 2 của tuần học số 1
 * (dữ liệu ĐKHP chỉ có số tuần, không có ngày cụ thể).
 */
export function buildScheduleIcs(courses: Course[], week1Monday: string): string {
  const events: LocalEvent[] = [];
  for (const course of courses) {
    for (const slot of course.schedules) {
      const start = DUT_PERIOD_TIMES[slot.startPeriod]?.start;
      const end = DUT_PERIOD_TIMES[slot.endPeriod]?.end;
      if (!start || !end) continue;
      for (const week of course.weeks) {
        events.push({
          title: course.name,
          // day: 2 = Thứ 2 ... 8 = Chủ nhật
          date: format(
            addDays(parseISO(week1Monday), (week - 1) * 7 + (slot.day - 2)),
            "yyyy-MM-dd",
          ),
          start,
          end,
          location: slot.room || undefined,
          description: [
            course.code,
            course.lecturer && `GV: ${course.lecturer}`,
            `Tiết ${slot.startPeriod}–${slot.endPeriod}`,
          ]
            .filter(Boolean)
            .join(" · "),
        });
      }
    }
  }
  return buildIcs(events, "Thời khóa biểu DUT");
}
