import { describe, expect, it } from "vitest";
import { postProcessDutTsv } from "../post-process";
import { parseExamText } from "@/lib/tools/exam-schedule/exams";

describe("postProcessDutTsv (exam)", () => {
  it("sửa nhiễu OCR rồi parse được lịch thi", () => {
    const raw = "1\t1O20503,2610.23.16\tAn toan Thong tin mang\tA\t\tNgay: 1O/12/2O26, Phong: C1.203, Gio: 7h0O, Xuat: 2C1";
    const out = postProcessDutTsv(raw, "exam");
    expect(out).toContain("Ngày: 10/12/2026, Phòng: C1.203, Giờ: 7h00, Xuất: 2C1");
    expect(out).toContain("1020503.2610.23.16");
    const { exams } = parseExamText(out);
    expect(exams).toHaveLength(1);
    expect(exams[0]).toMatchObject({ date: "2026-12-10", start: "07:00", room: "C1.203" });
  });
});
