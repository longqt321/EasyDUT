import type { Course } from "./types";

/**
 * Bảng màu pastel dùng cho các môn học trên TKB.
 * Mỗi môn được gán một màu luân phiên.
 */
export const PASTEL_COLORS = [
  "bg-blue-100 border-blue-400 text-blue-900",
  "bg-emerald-100 border-emerald-400 text-emerald-900",
  "bg-purple-100 border-purple-400 text-purple-900",
  "bg-amber-100 border-amber-400 text-amber-900",
  "bg-rose-100 border-rose-400 text-rose-900",
  "bg-indigo-100 border-indigo-400 text-indigo-900",
  "bg-teal-100 border-teal-400 text-teal-900",
  "bg-cyan-100 border-cyan-400 text-cyan-900",
  "bg-orange-100 border-orange-400 text-orange-900",
] as const;

/**
 * Placeholder mô tả định dạng dữ liệu cần dán, hiển thị trong textarea khi trống.
 * Không phải dữ liệu thật — chỉ minh họa cấu trúc cột (tab-separated).
 */
export const SCHEDULE_INPUT_PLACEHOLDER = `TT	Mã lớp học phần	Tên lớp học phần	T.Chỉ	Giảng viên	Thời khóa biểu	Tuần học	Đ.Ký lúc	(Đ)	(K)	(T)	(G)	SL	Dự bị	CLC	Trạng thái	Thao tác
1	1020413.2610.23.16	
Kiểm thử phần mềm
2	Võ Đức Hoàng	Thứ 2: 3-4,E2.404	1-16	7/22/2026 10:00:12 AM					42/52	0/0		ĐK thành công	Hủy
2	1020503.2610.23.12	
An toàn Thông tin mạng
2	Nguyễn Thế Xuân Ly	Thứ 3: 3-4,E2.404	1-16	7/27/2026 02:24:06 PM					34/50	0/0		ĐK thành công	Hủy
3	1021673.2610.23.16	
Thị giác máy tính
2	Huỳnh Hữu Hưng	Thứ 4: 4-5,F106	1-16	7/22/2026 10:00:12 AM					42/52	0/0		ĐK thành công	Hủy
4	1023140.2610.23.16	
Học máy và ứng dụng
2	Phạm Công Thắng	Thứ 6: 6-7,H106	1-16	7/22/2026 10:00:12 AM					80/80	0/0		ĐK thành công	Hủy`;

/**
 * Gán màu pastel cho mỗi môn.
 */
export function assignColors(courses: Course[]): Course[] {
  return courses.map((course, index) => ({
    ...course,
    color: PASTEL_COLORS[index % PASTEL_COLORS.length],
  }));
}

/** Các tiết học trong ngày */
export const PERIODS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Các ngày học trong tuần */
export const DAYS_OF_WEEK = [
  { day: 2, label: "Thứ 2" },
  { day: 3, label: "Thứ 3" },
  { day: 4, label: "Thứ 4" },
  { day: 5, label: "Thứ 5" },
  { day: 6, label: "Thứ 6" },
  { day: 7, label: "Thứ 7" },
] as const;
