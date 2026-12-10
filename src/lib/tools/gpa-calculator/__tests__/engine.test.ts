import { describe, expect, it } from "vitest";
import {
  adviseRetakes,
  allocateRemainingCredits,
  applyDegreeDowngrade,
  calculateGpaSummary,
  classifyGpa4,
  computeSemesterStats,
  computeGraduationScenarios,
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

    const summary = calculateGpaSummary(subjects, { programTotalCredits: 130 });
    expect(summary.countedCredits).toBe(6);
    expect(summary.passedCountedCredits).toBe(6);
    expect(summary.remainingCredits).toBe(124); // GDTC (included=false) does not eat into 130 TC CTĐT
    expect(summary.totalCredits).toBe(7);
    expect(summary.passedCredits).toBe(7);
    expect(summary.gpa4).toBe(3.5);
    expect(summary.gpa10).toBe(8.25);
    expect(summary.classification).toBe("Giỏi");
  });

  it("allocates remaining credits into discrete DUT 10-scale tiers (e.g. 3.85/4.0 over 48 TC = 34 TC A + 14 TC B+)", () => {
    const breakdown = allocateRemainingCredits(3.85 * 48, 48);
    expect(breakdown).toEqual([
      { letter: "A", min10: 8.5, credits: 34 },
      { letter: "B+", min10: 8.0, credits: 14 },
    ]);

    // Case matching user scenario: 82 TC passed, 48 TC remaining, target 3.60 (need ~3.85/4.0)
    const pred = predictTargetGpa(3.453, 82, 3.6, 48);
    expect(pred.status).toBe("possible");
    expect(pred.requiredGpa4).toBe(3.85);
    expect(pred.breakdown).toEqual([
      { letter: "A", min10: 8.5, credits: 34 },
      { letter: "B+", min10: 8.0, credits: 14 },
    ]);
    expect(pred.message).toContain("34 TC đạt A");
    expect(pred.message).toContain("14 TC đạt B+");
    expect(pred.message).toContain("không cần đạt toàn bộ điểm A");
  });

  it("handles failed (F) credits replacement in target prediction without double-counting", () => {
    // 97 TC passed @ 3.5 (339.5 pts) + 3 TC F (0 pts) = 100 counted TC, gpa4 = 3.395 -> 3.40
    // Remaining to 130 TC = 33 TC (which includes retaking the 3 TC F!)
    const pred = predictTargetGpa(3.395, 100, 3.6, 33, { failedCredits: 3 });
    expect(pred.status).toBe("possible");
    // Final total = (100 - 3) + 33 = 130 TC; needed = (3.60*130 - 339.5) / 33 = 3.89 <= 4.0!
    expect(pred.requiredGpa4).toBe(3.89);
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

  it("applies DUT 5% retake credit downgrade rule only to Xuất sắc and Giỏi", () => {
    // 130 TC -> 5% = 6.5 TC. 7 TC retake -> downgrade Xuất sắc -> Giỏi, Giỏi -> Khá
    const downgradedXs = applyDegreeDowngrade("Xuất sắc", 7, 130, false);
    expect(downgradedXs.isDowngraded).toBe(true);
    expect(downgradedXs.effectiveDegree).toBe("Giỏi");

    const downgradedGioi = applyDegreeDowngrade("Giỏi", 7, 130, false);
    expect(downgradedGioi.isDowngraded).toBe(true);
    expect(downgradedGioi.effectiveDegree).toBe("Khá");

    // Khá is never downgraded even if > 5%
    const kha = applyDegreeDowngrade("Khá", 12, 130, false);
    expect(kha.isDowngraded).toBe(false);
    expect(kha.effectiveDegree).toBe("Khá");

    // 6 TC <= 6.5 TC -> safe!
    const safe = applyDegreeDowngrade("Xuất sắc", 6, 130, false);
    expect(safe.isDowngraded).toBe(false);
    expect(safe.effectiveDegree).toBe("Xuất sắc");
  });

  it("recommends optimal retake subset within 5% budget via 0/1 Knapsack", () => {
    const subjects: GpaSubject[] = [
      { id: "1", name: "Môn A", credits: 3, score10: 9.0, letter: "A", included: true },
      { id: "2", name: "Môn B", credits: 3, score10: 9.0, letter: "A", included: true },
      { id: "3", name: "Triết học", credits: 3, score10: 5.2, letter: "D+", included: true }, // 1.5 -> +2.5 * 3
      { id: "4", name: "Phương pháp tính", credits: 3, score10: 5.6, letter: "C", included: true }, // 2.0 -> +2.0 * 3
      { id: "5", name: "Tiếng Nhật", credits: 1, score10: 6.7, letter: "C+", included: true }, // 2.5 -> +1.5 * 1
    ];
    // Total 13 TC, weighted4 = 12 + 12 + 4.5 + 6 + 2.5 = 37 -> GPA = 2.85
    // Program 130 TC -> 5% budget = 6.5 TC. Retaking Triết (3 TC) + PPT (3 TC) = 6 TC <= 6.5 TC!
    const advice = adviseRetakes(subjects, 3.6, 130, "A");
    expect(advice.recommendedCredits).toBeLessThanOrEqual(6.5);
    expect(advice.recommended.map((r) => r.subject.name)).toContain("Triết học");
    expect(advice.projectedGpa4).toBeGreaterThan(3.5);
  });

  it("incorporates projected current-semester courses into baseline GPA & Retake Advisor without recommending retaking them", () => {
    const subjects: GpaSubject[] = [
      { id: "1", semester: "1/2023-2024", name: "Triết học", credits: 3, score10: 5.2, letter: "D+", included: true, isProjected: false },
      { id: "2", semester: "2/2023-2024", name: "Môn 2", credits: 3, score10: 9.0, letter: "A", included: true, isProjected: false },
      { id: "3", semester: "1/2026-2027", name: "Kiểm thử phần mềm", credits: 3, score10: null, letter: "C", included: true, isProjected: true },
    ];

    const actual = calculateGpaSummary(subjects, { programTotalCredits: 130, includeProjected: false });
    const projected = calculateGpaSummary(subjects, { programTotalCredits: 130, includeProjected: true });
    expect(actual.countedCredits).toBe(6);
    expect(projected.countedCredits).toBe(9);
    expect(projected.gpa4).toBe(2.5); // (4.5 + 12 + 6) / 9 = 2.5

    // Retake Advisor uses projected baseline (including Kiểm thử phần mềm)
    // and NEVER suggests retaking Kiểm thử phần mềm (isProjected = true)!
    const advice = adviseRetakes(subjects, 3.2, 130, "A");
    expect(advice.includedProjectedCount).toBe(1);
    expect(advice.baselineGpa4).toBe(2.5);
    expect(advice.allCandidates.map((c) => c.subject.name)).not.toContain("Kiểm thử phần mềm");
    expect(advice.recommended.map((c) => c.subject.name)).toContain("Triết học");
    expect(advice.remainingCredits).toBe(121);
    expect(advice.requiredRemainingBefore?.requiredGpa4).toBeGreaterThan(
      advice.requiredRemainingAfter?.requiredGpa4 ?? 0,
    );

    const semStats = computeSemesterStats(subjects);
    expect(semStats).toHaveLength(3);
    expect(semStats[2].semester).toBe("1/2026-2027");
    expect(semStats[2].hasProjected).toBe(true);
  });

  it("computes best-case and safe-threshold scenarios for Xuất sắc / Giỏi / Khá", () => {
    const subjects: GpaSubject[] = [
      { id: "1", semester: "1/2023-2024", name: "Triết học", credits: 3, score10: 5.2, letter: "D+", included: true },
      { id: "2", semester: "2/2023-2024", name: "Môn 2", credits: 3, score10: 9.0, letter: "A", included: true },
      { id: "3", semester: "1/2026-2027", name: "Kỳ này", credits: 3, score10: null, letter: "C", included: true, isProjected: true },
    ];

    const result = computeGraduationScenarios(subjects, 100);
    expect(result.rows.map((r) => r.targetLabel)).toEqual([
      "Xuất sắc",
      "Giỏi",
      "Khá",
    ]);
    expect(result.projectedCredits).toBe(3);
    expect(result.futureCredits).toBe(91); // 100 - 6 đã học - 3 kỳ này

    const xs = result.rows[0];
    expect(xs.best.gpa4).toBeGreaterThan(xs.safe.gpa4);
    expect(xs.best.futureBreakdown).toEqual([
      { letter: "A", min10: 8.5, credits: 91 },
    ]);
    expect(xs.safe.requiredFutureGpa4).not.toBeNull();
    expect(xs.safe.requiredFutureGpa4!).toBeGreaterThan(3.2);
    expect(xs.safe.futureBreakdown.length).toBeGreaterThan(0);

    const kha = result.rows[2];
    expect(kha.safe.reachesTarget).toBe(true);
    expect(kha.safe.requiredFutureGpa4).toBeLessThan(
      xs.safe.requiredFutureGpa4!,
    );
  });

  it("excludes failed credits from the 5% improvement budget and warns on total retakes", () => {
    const subjects: GpaSubject[] = [
      { id: "f", name: "Môn F", credits: 3, score10: 2.0, letter: "F", included: true },
      { id: "a", name: "Môn A", credits: 3, score10: 9.0, letter: "A", included: true },
      { id: "b", name: "Môn C", credits: 3, score10: 6.0, letter: "C", included: true },
    ];
    const advice = adviseRetakes(subjects, 3.6, 100, "A");
    // 5% của 100 = 5 TC; F=3 TC không ăn quỹ → vẫn có 5 TC cho cải thiện
    expect(advice.remainingSafeBudget).toBe(5);
    expect(advice.recommended.map((r) => r.subject.name)).toContain("Môn C");

    const scenario = computeGraduationScenarios(subjects, 100);
    // Tổng học lại = F(3) + cải thiện(3) = 6 > 5 TC → hạ bậc
    expect(scenario.usedRetakeCredits).toBeGreaterThan(5);
    expect(scenario.warning).toContain("hạ 1 bậc");
    expect(scenario.rows[0].best.downgraded).toBe(true);
  });

  it("giới hạn số tín đề xuất và loại môn theo tên", () => {
    const subs: GpaSubject[] = [
      { id: "1", name: "Tiếng Nhật 1", credits: 3, score10: 5, letter: "D+", included: true, isProjected: false },
      { id: "2", name: "Toán rời rạc", credits: 3, score10: 5, letter: "D+", included: true, isProjected: false },
      { id: "3", name: "Lập trình", credits: 3, score10: 5, letter: "D+", included: true, isProjected: false },
      { id: "4", name: "Đã đạt", credits: 3, score10: 9, letter: "A", included: true, isProjected: false },
    ];
    const capped = adviseRetakes(subs, 4, 130, "A", { maxCredits: 2 });
    expect(capped.recommendedCredits).toBeLessThanOrEqual(2);

    const filtered = adviseRetakes(subs, 4, 130, "A", {
      maxCredits: 9,
      excludeNameContains: "tiếng nhật",
    });
    expect(filtered.allCandidates.map((c) => c.subject.name)).not.toContain("Tiếng Nhật 1");
    expect(filtered.allCandidates).toHaveLength(2);
  });
});
