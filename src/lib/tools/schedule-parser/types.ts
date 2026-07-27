/** Kiểu dữ liệu cho 1 buổi học trong tuần */
export interface ScheduleSlot {
  /** Thứ trong tuần: 2 = Thứ 2, ..., 7 = Thứ 7 */
  day: number;
  /** Tiết bắt đầu */
  startPeriod: number;
  /** Tiết kết thúc */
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
  color: string;
}

/** Chế độ xem: Lưới TKB hoặc Danh sách */
export type TabView = "grid" | "table";
