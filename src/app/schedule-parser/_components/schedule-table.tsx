import type { Course } from "@/lib/tools/schedule-parser/types";

interface ScheduleTableProps {
  courses: Course[];
}

/**
 * Hiển thị danh sách môn học chi tiết dạng bảng.
 */
export function ScheduleTable({ courses }: ScheduleTableProps) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-x-auto">
      <table className="w-full text-left text-xs border-collapse">
        <thead>
          <tr className="bg-slate-100 border-b border-slate-200 text-slate-600 font-bold">
            <th className="p-3">#</th>
            <th className="p-3">Mã LHP</th>
            <th className="p-3">Tên Lớp Học Phần</th>
            <th className="p-3 text-center">T.Chỉ</th>
            <th className="p-3">Giảng Viên</th>
            <th className="p-3">Thời Khóa Biểu</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {courses.map((course, idx) => (
            <tr key={course.id} className="hover:bg-slate-50">
              <td className="p-3 font-medium text-slate-400">{idx + 1}</td>
              <td className="p-3 font-mono font-semibold text-slate-700">
                {course.code}
              </td>
              <td className="p-3 font-bold text-slate-800">{course.name}</td>
              <td className="p-3 text-center font-bold text-blue-600">
                {course.credits}
              </td>
              <td className="p-3 text-slate-600">
                {course.lecturer || "Chưa cập nhật"}
              </td>
              <td className="p-3 space-y-1">
                {course.schedules.length > 0 ? (
                  course.schedules.map((s, sIdx) => (
                    <span
                      key={sIdx}
                      className="inline-block bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-[11px] mr-1"
                    >
                      Thứ {s.day}: Tiết {s.startPeriod}-{s.endPeriod} ({s.room})
                    </span>
                  ))
                ) : (
                  <span className="text-slate-400 italic">
                    Không có lịch cố định
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
