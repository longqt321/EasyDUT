import { describe, expect, it } from "vitest";
import {
  detectScheduleConflicts,
  filterCoursesByWeek,
  getAvailableWeeks,
  getVisibleDays,
  getVisiblePeriods,
} from "../schedule-engine";
import type { Course } from "../types";

const makeCourse = (overrides: Partial<Course>): Course => ({
  id: 1,
  code: "1020001.2610.23.01",
  name: "Môn A",
  credits: 3,
  lecturer: "GV A",
  schedules: [{ day: 2, startPeriod: 1, endPeriod: 3, room: "E101" }],
  weeks: [1, 2, 3, 4],
  weeksRaw: "1-4",
  status: "ĐK thành công",
  color: "",
  ...overrides,
});

describe("schedule-engine", () => {
  it("detects conflicts when day, periods, and weeks overlap", () => {
    const a = makeCourse({
      code: "1020001.2610.23.01",
      name: "Môn A",
      schedules: [{ day: 2, startPeriod: 2, endPeriod: 4, room: "E101" }],
      weeks: [1, 2, 3, 4],
    });
    const b = makeCourse({
      id: 2,
      code: "1020002.2610.23.02",
      name: "Môn B",
      schedules: [{ day: 2, startPeriod: 3, endPeriod: 5, room: "F102" }],
      weeks: [3, 4, 5, 6],
    });

    const conflicts = detectScheduleConflicts([a, b]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].startPeriod).toBe(3);
    expect(conflicts[0].endPeriod).toBe(4);
    expect(conflicts[0].sharedWeeks).toEqual([3, 4]);
  });

  it("does NOT report conflict when courses occur on disjoint weeks", () => {
    const a = makeCourse({
      code: "1020001.2610.23.01",
      schedules: [{ day: 2, startPeriod: 1, endPeriod: 3, room: "E101" }],
      weeks: [1, 2, 3, 4],
    });
    const b = makeCourse({
      id: 2,
      code: "1020002.2610.23.02",
      schedules: [{ day: 2, startPeriod: 1, endPeriod: 3, room: "F102" }],
      weeks: [5, 6, 7, 8],
    });

    expect(detectScheduleConflicts([a, b])).toHaveLength(0);
  });

  it("filters courses by week and computes available weeks, days, and periods", () => {
    const a = makeCourse({ weeks: [1, 2] });
    const b = makeCourse({
      id: 2,
      code: "1020002.2610.23.02",
      weeks: [2, 3],
      schedules: [{ day: 8, startPeriod: 11, endPeriod: 12, room: "Online" }],
    });

    expect(getAvailableWeeks([a, b])).toEqual([1, 2, 3]);
    expect(filterCoursesByWeek([a, b], 1)).toHaveLength(1);
    expect(filterCoursesByWeek([a, b], 2)).toHaveLength(2);
    expect(getVisibleDays([a])).toHaveLength(6);
    expect(getVisibleDays([a, b])).toHaveLength(7);
    expect(getVisiblePeriods([a])).toHaveLength(10);
    expect(getVisiblePeriods([a, b])).toHaveLength(12);
  });
});
