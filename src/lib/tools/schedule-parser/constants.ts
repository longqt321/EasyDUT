import type { Course } from "./types";

/**
 * Bảng màu pastel tương thích cả Light & Dark mode cho các môn học trên TKB.
 */
export const PASTEL_COLORS = [
  "bg-blue-50/90 border-blue-300 text-blue-950 dark:bg-blue-950/60 dark:border-blue-700/80 dark:text-blue-100",
  "bg-emerald-50/90 border-emerald-300 text-emerald-950 dark:bg-emerald-950/60 dark:border-emerald-700/80 dark:text-emerald-100",
  "bg-violet-50/90 border-violet-300 text-violet-950 dark:bg-violet-950/60 dark:border-violet-700/80 dark:text-violet-100",
  "bg-amber-50/90 border-amber-300 text-amber-950 dark:bg-amber-950/60 dark:border-amber-700/80 dark:text-amber-100",
  "bg-rose-50/90 border-rose-300 text-rose-950 dark:bg-rose-950/60 dark:border-rose-700/80 dark:text-rose-100",
  "bg-indigo-50/90 border-indigo-300 text-indigo-950 dark:bg-indigo-950/60 dark:border-indigo-700/80 dark:text-indigo-100",
  "bg-teal-50/90 border-teal-300 text-teal-950 dark:bg-teal-950/60 dark:border-teal-700/80 dark:text-teal-100",
  "bg-cyan-50/90 border-cyan-300 text-cyan-950 dark:bg-cyan-950/60 dark:border-cyan-700/80 dark:text-cyan-100",
  "bg-orange-50/90 border-orange-300 text-orange-950 dark:bg-orange-950/60 dark:border-orange-700/80 dark:text-orange-100",
] as const;

/** Khung giờ chuẩn theo tiết học của ĐH Bách khoa Đà Nẵng */
export const DUT_PERIOD_TIMES: Record<
  number,
  { start: string; end: string; session: "morning" | "afternoon" | "evening" }
> = {
  1: { start: "07:00", end: "07:50", session: "morning" },
  2: { start: "08:00", end: "08:50", session: "morning" },
  3: { start: "09:00", end: "09:50", session: "morning" },
  4: { start: "10:00", end: "10:50", session: "morning" },
  5: { start: "11:00", end: "11:50", session: "morning" },
  6: { start: "12:30", end: "13:20", session: "afternoon" },
  7: { start: "13:30", end: "14:20", session: "afternoon" },
  8: { start: "14:30", end: "15:20", session: "afternoon" },
  9: { start: "15:30", end: "16:20", session: "afternoon" },
  10: { start: "16:30", end: "17:20", session: "afternoon" },
  11: { start: "17:30", end: "18:20", session: "evening" },
  12: { start: "18:30", end: "19:20", session: "evening" },
};

/** Các ngày trong tuần (2..7 + 8 = Chủ nhật) */
export const ALL_DAYS_OF_WEEK = [
  { day: 2, label: "Thứ 2", shortLabel: "T2" },
  { day: 3, label: "Thứ 3", shortLabel: "T3" },
  { day: 4, label: "Thứ 4", shortLabel: "T4" },
  { day: 5, label: "Thứ 5", shortLabel: "T5" },
  { day: 6, label: "Thứ 6", shortLabel: "T6" },
  { day: 7, label: "Thứ 7", shortLabel: "T7" },
  { day: 8, label: "Chủ nhật", shortLabel: "CN" },
] as const;

export function getDayLabel(day: number): string {
  return ALL_DAYS_OF_WEEK.find((d) => d.day === day)?.label ?? `Thứ ${day}`;
}

/**
 * Dữ liệu mẫu chuẩn định dạng trang ĐKHP DUT để sinh viên thử nghiệm nhanh.
 */
export const SCHEDULE_SAMPLE_DATA = `TT	Mã lớp học phần	Tên lớp học phần	T.Chỉ	Giảng viên	Thời khóa biểu	Tuần học	Đ.Ký lúc	(Đ)	(K)	(T)	(G)	SL	Dự bị	CLC	Trạng thái	Thao tác
1	1020413.2610.23.16	
Kiểm thử phần mềm
2	Võ Đức Hoàng	Thứ 2: 3-4,E2.404	1-16	7/22/2026 10:00:12 AM					42/52	0/0		ĐK thành công	Hủy
2	1020503.2610.23.12	
An toàn Thông tin mạng
3	Nguyễn Thế Xuân Ly	Thứ 3: 3-5,E2.404	1-16	7/27/2026 02:24:06 PM					34/50	0/0		ĐK thành công	Hủy
3	1021673.2610.23.16	
Thị giác máy tính
2	Huỳnh Hữu Hưng	Thứ 4: 4-5,F106; Thứ 6: 1-2,F106	1-8,10-16	7/22/2026 10:00:12 AM					42/52	0/0		ĐK thành công	Hủy
4	1023140.2610.23.16	
Học máy và ứng dụng
3	Phạm Công Thắng	Thứ 5: 6-8,H106	1-16	7/22/2026 10:00:12 AM					80/80	0/0		ĐK thành công	Hủy
5	1023920.2610.23.16C	
Thực tập Công nghệ phần mềm
2	Nguyễn Văn Hiệu	Thứ 6: 6-7,C1.201	9-16	7/22/2026 10:05:00 AM					30/40	0/0		ĐK thành công	Hủy`;

/**
 * Script dán vào DevTools Console trên trang ĐKHP DUT.
 * Tự tìm đúng bảng chứa cột "Mã lớp học phần" (fallback bảng nhiều dòng nhất).
 */
export const COPY_TABLE_SCRIPT = `(() => {
  const tables = Array.from(document.querySelectorAll('table'));
  const target = tables.find(t => /Mã lớp học phần/i.test(t.innerText)) || tables.sort((a, b) => b.rows.length - a.rows.length)[0];
  if (!target) return console.error('❌ Không tìm thấy bảng ĐKHP trên trang này.');
  const tsv = Array.from(target.querySelectorAll('thead tr, tbody tr')).map(r => Array.from(r.querySelectorAll('th, td')).map(c => c.innerText.replace(/\\n+/g, ' ').trim()).join('\\t')).join('\\n');
  if (typeof copy === 'function') { copy(tsv); } else { navigator.clipboard.writeText(tsv); }
  console.log('✅ Đã sao chép bảng đăng ký học phần!');
})();`;

/** Gán màu pastel luân phiên cho từng môn học */
export function assignColors(courses: Course[]): Course[] {
  return courses.map((course, index) => ({
    ...course,
    color: PASTEL_COLORS[index % PASTEL_COLORS.length],
  }));
}
