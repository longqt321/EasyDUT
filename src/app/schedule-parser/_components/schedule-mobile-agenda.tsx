"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Calendar, Clock, MapPin, User } from "lucide-react";
import { DUT_PERIOD_TIMES } from "@/lib/tools/schedule-parser/constants";
import { getVisibleDays } from "@/lib/tools/schedule-parser/schedule-engine";
import type {
  Course,
  ScheduleConflict,
  ScheduleSlot,
} from "@/lib/tools/schedule-parser/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/shared/cn";

interface ScheduleMobileAgendaProps {
  courses: Course[];
  conflicts: ScheduleConflict[];
}

function getDefaultDay(courses: Course[]): number {
  const jsDay = new Date().getDay(); // 0 = Sun, 1 = Mon .. 6 = Sat
  const todayDut = jsDay === 0 ? 8 : jsDay + 1;
  const hasToday = courses.some((c) =>
    c.schedules.some((s) => s.day === todayDut),
  );
  if (hasToday) return todayDut;

  const firstWithClass = courses
    .flatMap((c) => c.schedules.map((s) => s.day))
    .sort((a, b) => a - b)[0];
  return firstWithClass ?? 2;
}

export function ScheduleMobileAgenda({
  courses,
  conflicts,
}: ScheduleMobileAgendaProps) {
  const days = getVisibleDays(courses);
  const [selectedDay, setSelectedDay] = useState<number>(() =>
    getDefaultDay(courses),
  );

  const countByDay = useMemo(() => {
    const map = new Map<number, number>();
    for (const c of courses) {
      for (const s of c.schedules) {
        map.set(s.day, (map.get(s.day) ?? 0) + 1);
      }
    }
    return map;
  }, [courses]);

  const conflictKeys = useMemo(() => {
    const set = new Set<string>();
    for (const conflict of conflicts) {
      for (const c of conflict.courses) {
        for (const s of c.schedules) {
          if (
            s.day === conflict.day &&
            s.startPeriod <= conflict.endPeriod &&
            conflict.startPeriod <= s.endPeriod
          ) {
            set.add(`${conflict.day}:${c.code}:${s.startPeriod}`);
          }
        }
      }
    }
    return set;
  }, [conflicts]);

  const dayItems = useMemo(() => {
    const list: { course: Course; slot: ScheduleSlot }[] = [];
    for (const course of courses) {
      for (const slot of course.schedules) {
        if (slot.day === selectedDay) {
          list.push({ course, slot });
        }
      }
    }
    return list.sort((a, b) => a.slot.startPeriod - b.slot.startPeriod);
  }, [courses, selectedDay]);

  return (
    <div className="block md:hidden space-y-4">
      {/* Day selector pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {days.map((d) => {
          const count = countByDay.get(d.day) ?? 0;
          const active = selectedDay === d.day;
          return (
            <button
              key={d.day}
              type="button"
              onClick={() => setSelectedDay(d.day)}
              className={cn(
                "flex flex-col items-center justify-center min-w-12 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer",
                active
                  ? "border-primary bg-primary text-primary-foreground shadow-xs"
                  : "border-border bg-card text-foreground hover:bg-muted",
              )}
            >
              <span>{d.shortLabel}</span>
              <span
                className={cn(
                  "mt-0.5 text-[10px]",
                  active ? "text-primary-foreground/85" : "text-muted-foreground",
                )}
              >
                {count} tiết
              </span>
            </button>
          );
        })}
      </div>

      {/* Day agenda cards */}
      {dayItems.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground text-sm">
            <Calendar className="size-8 mx-auto mb-2 opacity-40" />
            Không có lớp học nào trong ngày này.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {dayItems.map(({ course, slot }) => {
            const startTime = DUT_PERIOD_TIMES[slot.startPeriod]?.start;
            const endTime = DUT_PERIOD_TIMES[slot.endPeriod]?.end;
            const isConflicted = conflictKeys.has(
              `${slot.day}:${course.code}:${slot.startPeriod}`,
            );

            return (
              <div
                key={`${course.code}-${slot.startPeriod}-${slot.room}`}
                className={cn(
                  "rounded-2xl border p-4 space-y-2 shadow-2xs",
                  course.color,
                  isConflicted && "ring-2 ring-rose-500 dark:ring-rose-400",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-sm leading-snug">
                      {course.name}
                    </h3>
                    <p className="text-[11px] font-mono opacity-75 mt-0.5">
                      {course.code}
                    </p>
                  </div>
                  {isConflicted && (
                    <Badge variant="destructive" className="shrink-0">
                      <AlertTriangle className="size-3" />
                      Trùng
                    </Badge>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                  <div className="flex items-center gap-1.5">
                    <Clock className="size-3.5 shrink-0 opacity-75" />
                    <span className="tabular-nums">
                      Tiết {slot.startPeriod}–{slot.endPeriod}
                      {startTime && endTime ? ` (${startTime}–${endTime})` : ""}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <MapPin className="size-3.5 shrink-0 opacity-75" />
                    <span className="font-semibold">{slot.room}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-current/10 text-[11px] opacity-85">
                  <span className="flex items-center gap-1">
                    <User className="size-3" />
                    {course.lecturer || "Chưa cập nhật GV"}
                  </span>
                  {course.weeksRaw && <span>Tuần: {course.weeksRaw}</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
