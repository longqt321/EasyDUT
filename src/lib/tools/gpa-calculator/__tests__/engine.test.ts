import { describe, expect, it } from "vitest";
import {
  calculateGpaSummary,
  classifyGpa4,
  isNonGpaCourse,
  predictTargetGpa,
  score10ToLetter,
} from "../engine";
import type { GpaSubject } from "../types";

describe("DUT GPA grading engine", () => {
  it("converts score10 boundaries accurately to DUT letter grades", () => {
    expect(score10ToLetter(10)).toBe("A+");
    expect(score10ToLetter(9.5)).toBe("A+");
    expect(score10ToLetter(9.4)).toBe("A");
    expect(score10ToLetter(8.5)).toBe("A");
    expect(score10ToLetter(8.4)).toBe("B+");
    expect(score10ToLetter(8.0)).toBe("B+");
    expect(score10ToLetter(7.0)).toBe("B");
    expect(score10ToLetter(6.5)).toBe("C+");
    expect(score10ToLetter(5.5)).toBe("C");
    expect(score10ToLetter(5.0)).toBe("D+");
    expect(score10ToLetter(4.0)).toBe("D");
    expect(score10ToLetter(3.9)).toBe("F");
  });

  it("classifies GPA4 properly and detects non-GPA courses", () => {
    expect(classifyGpa4(3.65)).toBe("Xuất sắc");
    expect(classifyGpa4(3.2)).toBe("Giỏi");
    expect(classifyGpa4(2.8)).toBe("Khá");
    expect(classifyGpa4(2.1)).toBe("Trung bình");
    expect(classifyGpa4(1.5)).toBe("Yếu");
    expect(classifyGpa4(0.8)).toBe("Kém");

    expect(isNonGpaCourse("Giáo dục thể chất 1")).toBe(true);
    expect(isNonGpaCourse("Giáo dục quốc phòng và an ninh")).toBe(true);
    expect(isNonGpaCourse("Cấu trúc dữ liệu")).toBe(false);
  });

  it("calculates weighted GPA excluding non-GPA subjects", () => {
    const subjects: GpaSubject[] = [
      { id: "1", name: "Môn A", credits: 3, score10: 9.0, letter: "A", included: true },
      { id: "2", name: "Môn B", credits: 3, score10: 7.5, letter: "B", included: true },
      { id: "3", name: "GDTC 1", credits: 1, score10: 5.0, letter: "D+", included: false },
    ];

    const summary = calculateGpaSummary(subjects);
    expect(summary.countedCredits).toBe(6);
    expect(summary.totalCredits).toBe(7);
    expect(summary.passedCredits).toBe(7);
    expect(summary.gpa4).toBe(3.5);
    expect(summary.gpa10).toBe(8.25);
    expect(summary.classification).toBe("Giỏi");
  });

  it("predicts target GPA across possible, impossible, and achieved cases", () => {
    const possible = predictTargetGpa(3.0, 60, 3.2, 30);
    expect(possible.status).toBe("possible");
    expect(possible.requiredGpa4).toBe(3.6);
    expect(possible.recommendedLetter).toBe("A");

    const impossible = predictTargetGpa(2.5, 100, 3.6, 20);
    expect(impossible.status).toBe("impossible");
    expect(impossible.requiredGpa4).toBeGreaterThan(4.0);

    const achieved = predictTargetGpa(3.9, 100, 2.5, 10);
    expect(achieved.status).toBe("achieved");
  });
});
