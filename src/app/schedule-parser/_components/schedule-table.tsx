import { getDayLabel } from "@/lib/tools/schedule-parser/constants";
import type { Course } from "@/lib/tools/schedule-parser/types";
import { Badge } from "@/components/ui/badge";

interface ScheduleTableProps {
  courses: Course[];
}

function getStatusVariant(status: string) {
  if (/thành công/i.test(status)) return "success" as const;
  if (/dự bị|chờ/i.test(status)) return "warning" as const;
  if (/hủy|không/i.test(status)) return "destructive" as const;
  return "secondary" as const;
}

export function ScheduleTable({ courses }: ScheduleTableProps) {
  return (
    <div className="rounded-2xl border border-border bg-card shadow-xs overflow-x-auto">
      <table className="w-full text-left text-xs border-collapse">
        <thead>
          <tr className="border-b border-border bg-muted/60 text-muted-foreground font-semibold">
            <th className="p-3 w-10">#</th>
            <th className="p-3">Mã LHP</th>
            <th className="p-3">Tên Lớp Học Phần</th>
            <th className="p-3 text-center">T.Chỉ</th>
            <th className="p-3">Giảng Viên</th>
            <th className="p-3">Thời Khóa Biểu</th>
            <th className="p-3">Tuần học</th>
            <th className="p-3">Trạng thái</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {courses.map((course, idx) => (
            <tr
              key={`${course.code}-${idx}`}
              className="hover:bg-muted/40 transition-colors"
            >
              <td className="p-3 font-medium text-muted-foreground">
                {idx + 1}
              </td>
              <td className="p-3 font-mono font-semibold text-foreground whitespace-nowrap">
                {course.code}
              </td>
              <td className="p-3 font-semibold text-foreground">
                {course.name}
              </td>
              <td className="p-3 text-center font-bold text-primary">
                {course.credits}
              </td>
              <td className="p-3 text-muted-foreground">
                {course.lecturer || "Chưa cập nhật"}
              </td>
              <td className="p-3">
                <div className="flex flex-wrap gap-1">
                  {course.schedules.length > 0 ? (
                    course.schedules.map((s, sIdx) => (
                      <span
                        key={sIdx}
                        className="inline-block rounded-md border border-border bg-muted/60 px-2 py-0.5 text-[11px] text-foreground whitespace-nowrap"
                      >
                        {getDayLabel(s.day)}: T{s.startPeriod}–{s.endPeriod} (
                        {s.room})
                      </span>
                    ))
                  ) : (
                    <span className="text-muted-foreground italic">
                      Không có lịch cố định
                    </span>
                  )}
                </div>
              </td>
              <td className="p-3 font-mono text-muted-foreground whitespace-nowrap">
                {course.weeksRaw || "—"}
              </td>
              <td className="p-3 whitespace-nowrap">
                {course.status ? (
                  <Badge variant={getStatusVariant(course.status)}>
                    {course.status}
                  </Badge>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
