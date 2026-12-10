import { describe, expect, it } from "vitest";
import { buildIcs } from "../ics";
import { buildScheduleIcs } from "@/lib/tools/schedule-parser/ics";
import type { Course } from "@/lib/tools/schedule-parser/types";

describe("buildScheduleIcs", () => {
  const course: Course = {
    id: 1,
    code: "A1",
    name: "Giải tích",
    credits: 3,
    lecturer: "GV X",
    schedules: [{ day: 3, startPeriod: 1, endPeriod: 2, room: "B101" }],
    weeks: [1, 2],
    weeksRaw: "1-2",
    status: "",
    color: "",
  };

  it("sinh 1 sự kiện mỗi tuần, đúng ngày/giờ địa phương", () => {
    const ics = buildScheduleIcs([course], "2026-08-31");
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    // Tuần 1, Thứ 3 = 2026-09-01 07:00–08:50
    expect(ics).toContain("DTSTART:20260901T070000");
    expect(ics).toContain("DTEND:20260901T085000");
    expect(ics).toContain("DTSTART:20260908T070000");
    expect(ics).toContain("LOCATION:B101");
  });

  it("buildIcs nhận sự kiện tuỳ ý", () => {
    const ics = buildIcs(
      [{ title: "Thi", date: "2026-12-20", start: "07:00", end: "09:00" }],
      "Lịch thi",
    );
    expect(ics).toContain("DTSTART:20261220T070000");
  });
});
