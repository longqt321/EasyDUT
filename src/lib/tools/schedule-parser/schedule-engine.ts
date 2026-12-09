import { ALL_DAYS_OF_WEEK } from "./constants";
import type { Course, ScheduleConflict, ScheduleSlot } from "./types";

/** Lấy danh sách tất cả các tuần học xuất hiện trong TKB (đã sắp xếp tăng dần) */
export function getAvailableWeeks(courses: Course[]): number[] {
  const weekSet = new Set<number>();
  for (const c of courses) {
    for (const w of c.weeks) {
      weekSet.add(w);
    }
  }
  return Array.from(weekSet).sort((a, b) => a - b);
}

/** Kiểm tra 1 môn học có diễn ra trong tuần `week` hay không */
export function isCourseActiveInWeek(course: Course, week: number | null): boolean {
  if (week === null) return true;
  if (course.weeks.length === 0) return true;
  return course.weeks.includes(week);
}

/** Lọc danh sách môn học theo tuần (null = tất cả các tuần) */
export function filterCoursesByWeek(
  courses: Course[],
  selectedWeek: number | null,
): Course[] {
  if (selectedWeek === null) return courses;
  return courses.filter((c) => isCourseActiveInWeek(c, selectedWeek));
}

/** Tìm tập giao giữa 2 danh sách tuần học (trả về null nếu 1 trong 2 không khai báo tuần) */
function getSharedWeeks(weeksA: number[], weeksB: number[]): number[] {
  if (weeksA.length === 0 && weeksB.length === 0) return [];
  if (weeksA.length === 0) return weeksB;
  if (weeksB.length === 0) return weeksA;
  const setB = new Set(weeksB);
  return weeksA.filter((w) => setB.has(w));
}

function slotsOverlap(a: ScheduleSlot, b: ScheduleSlot): boolean {
  return (
    a.day === b.day &&
    a.startPeriod <= b.endPeriod &&
    b.startPeriod <= a.endPeriod
  );
}

/**
 * Phát hiện tất cả các cặp môn bị trùng lịch (trùng thứ, trùng tiết, và giao nhau về tuần học).
 */
export function detectScheduleConflicts(
  courses: Course[],
  selectedWeek: number | null = null,
): ScheduleConflict[] {
  const active = filterCoursesByWeek(courses, selectedWeek);
  const conflicts: ScheduleConflict[] = [];

  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const courseA = active[i];
      const courseB = active[j];

      const bothHaveWeeks =
        courseA.weeks.length > 0 && courseB.weeks.length > 0;
      const sharedWeeks = getSharedWeeks(courseA.weeks, courseB.weeks);
      if (bothHaveWeeks && sharedWeeks.length === 0) {
        continue;
      }

      for (const slotA of courseA.schedules) {
        for (const slotB of courseB.schedules) {
          if (slotsOverlap(slotA, slotB)) {
            conflicts.push({
              day: slotA.day,
              startPeriod: Math.max(slotA.startPeriod, slotB.startPeriod),
              endPeriod: Math.min(slotA.endPeriod, slotB.endPeriod),
              sharedWeeks,
              courses: [courseA, courseB],
            });
          }
        }
      }
    }
  }

  return conflicts;
}

/** Lấy danh sách các ngày cần hiển thị (mặc định T2–T7, tự thêm Chủ nhật nếu có lớp) */
export function getVisibleDays(courses: Course[]) {
  const hasSunday = courses.some((c) => c.schedules.some((s) => s.day === 8));
  return hasSunday ? ALL_DAYS_OF_WEEK : ALL_DAYS_OF_WEEK.slice(0, 6);
}

/** Lấy danh sách tiết cần hiển thị (mặc định 1..10, tự mở rộng nếu có tiết 11–12) */
export function getVisiblePeriods(courses: Course[]): number[] {
  let maxPeriod = 10;
  for (const c of courses) {
    for (const s of c.schedules) {
      if (s.endPeriod > maxPeriod) maxPeriod = s.endPeriod;
    }
  }
  return Array.from({ length: maxPeriod }, (_, i) => i + 1);
}
