import { describe, expect, it } from "vitest";
import { examsToEvents, parseExamText, sortExams, storedExamsSchema, type Exam } from "../exams";

const ex = (id: string, date: string, start = "07:00"): Exam => ({
  id,
  name: id,
  date,
  start,
  end: "09:00",
  room: "",
});

describe("exams", () => {
  it("sắp xếp theo ngày rồi giờ", () => {
    const sorted = sortExams([ex("c", "2026-12-21"), ex("b", "2026-12-20", "13:30"), ex("a", "2026-12-20")]);
    expect(sorted.map((e) => e.id)).toEqual(["a", "b", "c"]);
  });

  it("schema từ chối dữ liệu hỏng", () => {
    expect(storedExamsSchema.safeParse({ exams: [{ id: 1 }] }).success).toBe(false);
    expect(storedExamsSchema.safeParse({ exams: [ex("a", "2026-12-20")] }).success).toBe(true);
  });

  it("examsToEvents bỏ phòng rỗng", () => {
    expect(examsToEvents([ex("a", "2026-12-20")])[0].location).toBeUndefined();
  });

  it("đọc bảng lịch thi từ cổng SV", () => {
    const tsv = [
      "TT\tMã lớp học phần\tTên lớp học phần\tNhóm thi\tThi chung\tLịch thi cuối kỳ (Ngày; phòng; giờ/xuất thi)",
      "1\t1020503.2610.23.16\tAn toàn Thông tin mạng\tA\t✓\tNgày: 10/12/2026, Phòng: C1.203, Giờ: 7h00, Xuất: 2C1",
      "2\t1024080.2610.22.15\tChuyên đề công nghệ thông tin\t-\t\tNgày: 19/12/2026, Phòng: H106, Giờ: 13h00, Xuất: 2C3",
      "7\t1023930.2610.23.16\tTH Quản trị mạng (1TC)\t-\t\t",
      "8\t1021673.2610.23.16\tThi giác máy tính\t-\t\tNgày: 22/12/2026, Phòng: E2.201, Giờ: 13:00:00, Xuất: 1P1",
    ].join("\n");
    const { exams, unscheduled } = parseExamText(tsv);
    expect(unscheduled).toBe(1);
    expect(exams).toHaveLength(3);
    expect(exams[0]).toMatchObject({
      name: "An toàn Thông tin mạng",
      date: "2026-12-10",
      start: "07:00",
      end: "08:30",
      room: "C1.203",
    });
    expect(exams[1]).toMatchObject({ date: "2026-12-19", start: "13:00", room: "H106" });
    expect(exams[2]).toMatchObject({ date: "2026-12-22", start: "13:00" });
  });
});
