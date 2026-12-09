import { describe, expect, it } from "vitest";
import { GPA_SAMPLE_DATA, parseGradesText } from "../parser";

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
});
