import type { Course } from "@/lib/tools/schedule-parser/types";
import { PERIODS, DAYS_OF_WEEK } from "@/lib/tools/schedule-parser/constants";

interface ScheduleGridProps {
  courses: Course[];
}

/**
 * Hiển thị Thời Khóa Biểu dạng lưới (Tiết x Thứ).
 * Dùng rowSpan cho môn học kéo dài nhiều tiết.
 */
export function ScheduleGrid({ courses }: ScheduleGridProps) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-x-auto">
      <table className="w-full border-collapse min-w-200">
        <thead>
          <tr className="bg-slate-100 border-b border-slate-200">
            <th className="p-3 text-xs font-bold text-slate-600 border-r border-slate-200 w-20 text-center">
              Tiết
            </th>
            {DAYS_OF_WEEK.map((d) => (
              <th
                key={d.day}
                className="p-3 text-sm font-bold text-slate-700 border-r border-slate-200 text-center"
              >
                {d.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PERIODS.map((p) => (
            <tr key={p} className="border-b border-slate-200 text-xs">
              <td className="p-2 border-r border-slate-200 bg-slate-50 font-semibold text-center text-slate-500">
                Tiết {p}
              </td>
              {DAYS_OF_WEEK.map((d) => {
                const matchingCourse = courses.find((c) =>
                  c.schedules.some(
                    (s) =>
                      s.day === d.day && s.startPeriod <= p && s.endPeriod >= p,
                  ),
                );

                if (!matchingCourse) {
                  return (
                    <td
                      key={d.day}
                      className="p-1 border-r border-slate-200 h-12"
                    />
                  );
                }

                const slot = matchingCourse.schedules.find(
                  (s) =>
                    s.day === d.day && s.startPeriod <= p && s.endPeriod >= p,
                )!;

                if (slot.startPeriod === p) {
                  const rowSpan = slot.endPeriod - slot.startPeriod + 1;
                  return (
                    <td
                      key={d.day}
                      rowSpan={rowSpan}
                      className={`p-2 border border-slate-300 align-top rounded-lg transition-all ${matchingCourse.color}`}
                    >
                      <div className="font-bold text-xs">
                        {matchingCourse.name}
                      </div>
                      <div className="text-[11px] mt-1 opacity-90">
                        📍 Phòng:{" "}
                        <span className="font-semibold">{slot.room}</span>
                      </div>
                      <div className="text-[10px] mt-0.5 opacity-80">
                        🕒 Tiết {slot.startPeriod}-{slot.endPeriod}
                      </div>
                      <div className="text-[10px] mt-0.5 opacity-80 italic truncate">
                        👨‍🏫 {matchingCourse.lecturer}
                      </div>
                    </td>
                  );
                }

                return null;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
