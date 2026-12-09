/** Kiểu dữ liệu cho 1 buổi học trong tuần */
export interface ScheduleSlot {
  /** Thứ trong tuần: 2 = Thứ 2, ..., 7 = Thứ 7, 8 = Chủ nhật */
  day: number;
  /** Tiết bắt đầu (1..12) */
  startPeriod: number;
  /** Tiết kết thúc (1..12) */
  endPeriod: number;
  /** Phòng học */
  room: string;
}

/** Kiểu dữ liệu Lớp học phần */
export interface Course {
  id: number;
  code: string;
  name: string;
  credits: number;
  lecturer: string;
  schedules: ScheduleSlot[];
  /** Danh sách số tuần học (đã bung từ chuỗi tuần học) */
  weeks: number[];
  /** Chuỗi tuần học gốc, ví dụ: "1-16", "2-8,10-16" */
  weeksRaw: string;
  /** Trạng thái đăng ký, ví dụ: "ĐK thành công", "Dự bị" */
  status: string;
  /** Class Tailwind màu sắc cho ô TKB */
  color: string;
}

/** Cảnh báo phát sinh trong quá trình parse */
export interface ParseWarning {
  message: string;
  raw?: string;
}

/** Kết quả trả về từ parser */
export interface ParseScheduleResult {
  courses: Course[];
  warnings: ParseWarning[];
  skippedLines: number;
}

/** Cặp môn bị trùng lịch học */
export interface ScheduleConflict {
  day: number;
  startPeriod: number;
  endPeriod: number;
  sharedWeeks: number[];
  courses: [Course, Course];
}
