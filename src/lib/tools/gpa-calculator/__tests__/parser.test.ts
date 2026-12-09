import { describe, expect, it } from "vitest";
import { GPA_SAMPLE_DATA, mergeGradeSubjects, parseGradesText } from "../parser";

describe("parseGradesText", () => {
  it("parses DUT sample grade table, merges retakes keeping highest score, and excludes GDTC", () => {
    const result = parseGradesText(GPA_SAMPLE_DATA);
    expect(result.warnings).toEqual([]);
    expect(result.mergedRetakes).toBe(1);
    // 7 rows with 1 retake of Hệ điều hành -> 6 unique subjects
    expect(result.subjects).toHaveLength(6);

    const os = result.subjects.find((s) => s.code === "1020213");
    expect(os?.letter).toBe("A");
    expect(os?.score10).toBe(8.5);

    const gdtc = result.subjects.find((s) => s.code === "3110011");
    expect(gdtc?.included).toBe(false);
  });

  it("parses simple 3-column Excel/Sheets paste without header", () => {
    const simple = "Giải tích 1\t3\t8.5\nVật lý đại cương\t2\tB+";
    const result = parseGradesText(simple);
    expect(result.subjects).toHaveLength(2);
    expect(result.subjects[0].letter).toBe("A");
    expect(result.subjects[1].letter).toBe("B+");
  });

  it("parses full 18-column sv.dut.udn.vn transcript, supports A+, and skips ungraded/0-credit courses", () => {
    const dutTranscript = [
      "TT\tThông tin lớp học phần\tChi tiết điểm đánh giá lớp học phần\tKhảo sát ý kiến",
      "Kỳ/ Năm học\tKỳ phụ\tMã lớp học phần\tTên lớp học phần\tSố TC\tCông thức điểm\tBT\tCK\tDA\tGK\tQT\tTH\tTN\tThang 10\tThang 4\tChữ\tLấy ý kiến\tĐã góp ý",
      "65\t1/2026-2027\t\t1020413.2610.23.16\tKiểm thử phần mềm\t2\t[GK]*0.20+[BT]*0.20+[CK]*0.60\t\t\t\t9.0\t\t\t\t\t\t\t\t",
      "59\t2/2025-2026\t\t1020252.2520.23.99\tCông nghệ phần mềm\t2\t[GK]*0.20+[BT]*0.20+[CK]*0.60\t8.3\t8.5\t\t6.0\t\t\t\t8.0\t3.5\tB+\t\t",
      "56\t2/2025-2026\t\t1023880.2520.23.99\tLập trình mạng\t2.5\t[BT]*0.16+[GK]*0.16+[TH]*0.20+[CK]*0.48\t6.5\t9.5\t\t9.5\t\t10.0\t\t9.1\t4.0\tA\t\t",
      "53\t2/2025-2026\t\t1023890.2520.23.99A\tTH Lập trình mạng (0.5TC)\t0\t[CK]*1.00\t\t10.0\t\t\t\t\t\t10.0\t4.0\tA+\t\t",
      "18\t2/2023-2024\t\t1023280.2320.23.16\tCấu trúc dữ liệu\t2\t[GK]*0.30+[BT]*0.20+[CK]*0.50\t10.0\t9.5\t\t9.0\t\t\t\t9.5\t4.0\tA+\t\t",
    ].join("\n");

    const result = parseGradesText(dutTranscript);
    expect(result.warnings).toEqual([]);
    expect(result.skippedZeroCredits).toBe(1); // TH 0TC
    expect(result.projectedCount).toBe(1); // Kiểm thử phần mềm (đang học kỳ này)
    expect(result.subjects).toHaveLength(4);
    expect(result.subjects[0]).toMatchObject({
      name: "Kiểm thử phần mềm",
      credits: 2,
      isProjected: true,
      letter: "B+",
    });
    expect(result.subjects[1]).toMatchObject({
      name: "Công nghệ phần mềm",
      credits: 2,
      score10: 8.0,
      letter: "B+",
      isProjected: false,
    });
    expect(result.subjects[2]).toMatchObject({
      name: "Lập trình mạng",
      credits: 2.5,
      score10: 9.1,
      letter: "A",
    });
    expect(result.subjects[3]).toMatchObject({
      name: "Cấu trúc dữ liệu",
      credits: 2,
      score10: 9.5,
      letter: "A+",
    });
  });

  it("distinguishes multi-screenshot overlap duplicates from real retakes", () => {
    const img1 = parseGradesText(
      "59\t2/2025-2026\t\t1020252.2520.23.99\tCông nghệ phần mềm\t2\t[GK]*0.2\t8.3\t8.5\t\t6.0\t\t\t\t8.0\t3.5\tB+\t\t",
    );
    // Same screenshot overlap (exact same full class code) -> skipped duplicate, NOT retake!
    const img2Overlap = parseGradesText(
      "59\t2/2025-2026\t\t1020252.2520.23.99\tCông nghệ phần mềm\t2\t[GK]*0.2\t8.3\t8.5\t\t6.0\t\t\t\t8.0\t3.5\tB+\t\t",
    );
    const mergedOverlap = mergeGradeSubjects(img1.subjects, img2Overlap.subjects);
    expect(mergedOverlap.skippedDuplicates).toBe(1);
    expect(mergedOverlap.mergedRetakes).toBe(0);
    expect(mergedOverlap.subjects[0].isRetake).toBe(false);

    // Real retake in a later semester (same base code 1020252, higher score A) -> merged retake, isRetake = true!
    const img3Retake = parseGradesText(
      "70\t1/2026-2027\t\t1020252.2610.23.16\tCông nghệ phần mềm\t2\t[GK]*0.2\t9.0\t9.0\t\t9.0\t\t\t\t9.0\t4.0\tA\t\t",
    );
    const mergedRetake = mergeGradeSubjects(
      mergedOverlap.subjects,
      img3Retake.subjects,
    );
    expect(mergedRetake.mergedRetakes).toBe(1);
    expect(mergedRetake.subjects[0].letter).toBe("A");
    expect(mergedRetake.subjects[0].isRetake).toBe(true);
  });
});
