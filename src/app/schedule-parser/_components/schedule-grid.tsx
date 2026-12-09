import { AlertTriangle, Clock, MapPin, User } from "lucide-react";
import {
  DUT_PERIOD_TIMES,
  getDayLabel,
} from "@/lib/tools/schedule-parser/constants";
import {
  getVisibleDays,
  getVisiblePeriods,
} from "@/lib/tools/schedule-parser/schedule-engine";
import type {
  Course,
  ScheduleConflict,
  ScheduleSlot,
} from "@/lib/tools/schedule-parser/types";
import { cn } from "@/lib/shared/cn";

interface ScheduleGridProps {
  courses: Course[];
  conflicts: ScheduleConflict[];
}

interface PositionedItem {
  course: Course;
  slot: ScheduleSlot;
  lane: number;
  laneCount: number;
  hasConflict: boolean;
}

/**
 * Xếp các buổi học trong cùng 1 ngày vào các lane ngang nếu bị trùng tiết,
 * đảm bảo không bao giờ ẩn môn hoặc vỡ layout.
 */
function layoutDayItems(
  day: number,
  courses: Course[],
  conflictCourseCodes: Set<string>,
): PositionedItem[] {
  const raw: { course: Course; slot: ScheduleSlot }[] = [];
  for (const course of courses) {
    for (const slot of course.schedules) {
      if (slot.day === day) {
        raw.push({ course, slot });
      }
    }
  }
  raw.sort(
    (a, b) =>
      a.slot.startPeriod - b.slot.startPeriod ||
      b.slot.endPeriod - a.slot.endPeriod,
  );

  // Gom nhóm các buổi học liên thông chồng lấn nhau
  const clusters: { course: Course; slot: ScheduleSlot }[][] = [];
  let currentCluster: { course: Course; slot: ScheduleSlot }[] = [];
  let clusterEnd = -1;

  for (const item of raw) {
    if (currentCluster.length === 0 || item.slot.startPeriod <= clusterEnd) {
      currentCluster.push(item);
      clusterEnd = Math.max(clusterEnd, item.slot.endPeriod);
    } else {
      clusters.push(currentCluster);
      currentCluster = [item];
      clusterEnd = item.slot.endPeriod;
    }
  }
  if (currentCluster.length > 0) clusters.push(currentCluster);

  const positioned: PositionedItem[] = [];
  for (const cluster of clusters) {
    const laneEnds: number[] = [];
    const assigned: { course: Course; slot: ScheduleSlot; lane: number }[] = [];

    for (const item of cluster) {
      let lane = laneEnds.findIndex((end) => end < item.slot.startPeriod);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(item.slot.endPeriod);
      } else {
        laneEnds[lane] = item.slot.endPeriod;
      }
      assigned.push({ ...item, lane });
    }

    const laneCount = Math.max(1, laneEnds.length);
    for (const a of assigned) {
      const hasConflict =
        laneCount > 1 &&
        conflictCourseCodes.has(`${day}:${a.course.code}:${a.slot.startPeriod}`);
      positioned.push({ ...a, laneCount, hasConflict });
    }
  }

  return positioned;
}

const ROW_HEIGHT_PX = 68;

export function ScheduleGrid({ courses, conflicts }: ScheduleGridProps) {
  const days = getVisibleDays(courses);
  const periods = getVisiblePeriods(courses);

  const conflictKeys = new Set<string>();
  for (const conflict of conflicts) {
    for (const c of conflict.courses) {
      for (const s of c.schedules) {
        if (
          s.day === conflict.day &&
          s.startPeriod <= conflict.endPeriod &&
          conflict.startPeriod <= s.endPeriod
        ) {
          conflictKeys.add(`${conflict.day}:${c.code}:${s.startPeriod}`);
        }
      }
    }
  }

  return (
    <div className="hidden md:block rounded-2xl border border-border bg-card shadow-xs overflow-x-auto">
      <div className="min-w-[820px]">
        {/* Header row */}
        <div
          className="grid border-b border-border bg-muted/60"
          style={{
            gridTemplateColumns: `92px repeat(${days.length}, minmax(0, 1fr))`,
          }}
        >
          <div className="p-3 text-center text-xs font-semibold text-muted-foreground border-r border-border">
            Tiết / Giờ
          </div>
          {days.map((d) => (
            <div
              key={d.day}
              className="p-3 text-center text-sm font-semibold text-foreground border-r last:border-r-0 border-border"
            >
              {d.label}
            </div>
          ))}
        </div>

        {/* Body grid */}
        <div
          className="grid"
          style={{
            gridTemplateColumns: `92px repeat(${days.length}, minmax(0, 1fr))`,
          }}
        >
          {/* Left period axis */}
          <div className="border-r border-border bg-muted/25">
            {periods.map((p) => {
              const time = DUT_PERIOD_TIMES[p];
              const isSessionBreak = p === 5 || p === 10;
              return (
                <div
                  key={p}
                  style={{ height: ROW_HEIGHT_PX }}
                  className={cn(
                    "flex flex-col items-center justify-center px-2 text-center border-b border-border",
                    isSessionBreak && "border-b-2 border-b-primary/25",
                  )}
                >
                  <span className="text-xs font-bold text-foreground">
                    Tiết {p}
                  </span>
                  {time && (
                    <span className="text-[10px] text-muted-foreground mt-0.5 tabular-nums">
                      {time.start}–{time.end}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Day columns */}
          {days.map((d) => {
            const items = layoutDayItems(d.day, courses, conflictKeys);
            return (
              <div
                key={d.day}
                className="relative border-r last:border-r-0 border-border"
                style={{ height: periods.length * ROW_HEIGHT_PX }}
              >
                {/* Background period lines */}
                {periods.map((p) => (
                  <div
                    key={p}
                    style={{ height: ROW_HEIGHT_PX }}
                    className={cn(
                      "border-b border-border/70",
                      (p === 5 || p === 10) && "border-b-2 border-b-primary/25",
                    )}
                  />
                ))}

                {/* Positioned course blocks */}
                {items.map((item) => {
                  const top = (item.slot.startPeriod - 1) * ROW_HEIGHT_PX + 3;
                  const height =
                    (item.slot.endPeriod - item.slot.startPeriod + 1) *
                      ROW_HEIGHT_PX -
                    6;
                  const widthPct = 100 / item.laneCount;
                  const leftPct = item.lane * widthPct;
                  const startTime = DUT_PERIOD_TIMES[item.slot.startPeriod]?.start;
                  const endTime = DUT_PERIOD_TIMES[item.slot.endPeriod]?.end;

                  return (
                    <div
                      key={`${item.course.code}-${item.slot.day}-${item.slot.startPeriod}-${item.slot.room}`}
                      style={{
                        top,
                        height,
                        left: `calc(${leftPct}% + 3px)`,
                        width: `calc(${widthPct}% - 6px)`,
                      }}
                      title={`${item.course.name} (${getDayLabel(item.slot.day)}, Tiết ${item.slot.startPeriod}-${item.slot.endPeriod}, Phòng ${item.slot.room})`}
                      className={cn(
                        "absolute z-10 flex flex-col overflow-hidden rounded-xl border p-2 text-xs shadow-2xs transition-shadow hover:z-20 hover:shadow-md",
                        item.course.color,
                        item.hasConflict &&
                          "ring-2 ring-rose-500 dark:ring-rose-400",
                      )}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="font-bold leading-snug line-clamp-2">
                          {item.course.name}
                        </span>
                        {item.hasConflict && (
                          <AlertTriangle
                            className="size-3.5 shrink-0 text-rose-600 dark:text-rose-400"
                            aria-label="Trùng lịch"
                          />
                        )}
                      </div>

                      <div className="mt-1 space-y-0.5 text-[11px] opacity-90">
                        <div className="flex items-center gap-1 truncate">
                          <MapPin className="size-3 shrink-0 opacity-75" />
                          <span className="font-semibold truncate">
                            {item.slot.room}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 truncate opacity-85 tabular-nums">
                          <Clock className="size-3 shrink-0 opacity-75" />
                          <span>
                            T{item.slot.startPeriod}–{item.slot.endPeriod}
                            {startTime && endTime ? ` (${startTime})` : ""}
                          </span>
                        </div>
                        {item.course.lecturer &&
                          item.slot.endPeriod - item.slot.startPeriod >= 1 && (
                            <div className="flex items-center gap-1 truncate opacity-80">
                              <User className="size-3 shrink-0 opacity-75" />
                              <span className="truncate">
                                {item.course.lecturer}
                              </span>
                            </div>
                          )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
