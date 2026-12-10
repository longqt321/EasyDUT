import type {
  CreditBreakdownItem,
  GpaSubject,
  GpaSummary,
  GraduationScenarios,
  LetterGrade,
  RetakeAdviceResult,
  RetakeCandidate,
  ScenarioResult,
  ScenarioTargetRow,
  SemesterStat,
  TargetPrediction,
} from "./types";

/** Các mức tổng tín chỉ CTĐT phổ biến tại ĐH Bách khoa Đà Nẵng */
export const DUT_PROGRAM_PRESETS = [
  { label: "Cử nhân (130 TC)", credits: 130 },
  { label: "Kỹ sư (150 TC)", credits: 150 },
  { label: "Kỹ sư 5 năm (180 TC)", credits: 180 },
] as const;

/** Bảng quy đổi thang điểm chuẩn ĐH Bách khoa Đà Nẵng (ĐH Đà Nẵng) */
export const DUT_GRADE_SCALE: readonly {
  letter: LetterGrade;
  min10: number;
  max10: number;
  score4: number;
  mid10: number;
}[] = [
  { letter: "A+", min10: 9.5, max10: 10.0, score4: 4.0, mid10: 9.7 },
  { letter: "A", min10: 8.5, max10: 9.49, score4: 4.0, mid10: 9.0 },
  { letter: "B+", min10: 8.0, max10: 8.49, score4: 3.5, mid10: 8.2 },
  { letter: "B", min10: 7.0, max10: 7.99, score4: 3.0, mid10: 7.5 },
  { letter: "C+", min10: 6.5, max10: 6.99, score4: 2.5, mid10: 6.7 },
  { letter: "C", min10: 5.5, max10: 6.49, score4: 2.0, mid10: 6.0 },
  { letter: "D+", min10: 5.0, max10: 5.49, score4: 1.5, mid10: 5.2 },
  { letter: "D", min10: 4.0, max10: 4.99, score4: 1.0, mid10: 4.5 },
  { letter: "F", min10: 0.0, max10: 3.99, score4: 0.0, mid10: 2.0 },
] as const;

export const LETTER_GRADES: readonly LetterGrade[] = DUT_GRADE_SCALE.map(
  (g) => g.letter,
);

export function isValidLetterGrade(value: string): value is LetterGrade {
  return LETTER_GRADES.includes(value.toUpperCase() as LetterGrade);
}

/** Quy đổi điểm hệ 10 → điểm chữ chuẩn DUT (làm tròn 1 chữ số thập phân theo quy chế) */
export function score10ToLetter(score10: number): LetterGrade {
  const clamped = Math.max(0, Math.min(10, Math.round(score10 * 10) / 10));
  if (clamped >= 9.5) return "A+";
  if (clamped >= 8.5) return "A";
  if (clamped >= 8.0) return "B+";
  if (clamped >= 7.0) return "B";
  if (clamped >= 6.5) return "C+";
  if (clamped >= 5.5) return "C";
  if (clamped >= 5.0) return "D+";
  if (clamped >= 4.0) return "D";
  return "F";
}

export function letterToScore4(letter: LetterGrade): number {
  return DUT_GRADE_SCALE.find((g) => g.letter === letter)?.score4 ?? 0;
}

export function letterToMidScore10(letter: LetterGrade): number {
  return DUT_GRADE_SCALE.find((g) => g.letter === letter)?.mid10 ?? 0;
}

/** Xếp loại học lực theo GPA thang 4 chuẩn ĐH Đà Nẵng */
export function classifyGpa4(gpa4: number): string {
  if (gpa4 >= 3.6) return "Xuất sắc";
  if (gpa4 >= 3.2) return "Giỏi";
  if (gpa4 >= 2.5) return "Khá";
  if (gpa4 >= 2.0) return "Trung bình";
  if (gpa4 >= 1.0) return "Yếu";
  return "Kém";
}

/** Tự nhận diện các học phần điều kiện không tính vào GPA tích lũy (GDTC, GDQP) */
export function isNonGpaCourse(name: string): boolean {
  return /giáo dục thể chất|gdtc|giáo dục quốc phòng|gdqp|quốc phòng|thể chất/i.test(
    name,
  );
}

/**
 * Áp dụng quy chế hạ bậc tốt nghiệp tại ĐH Bách khoa Đà Nẵng (Thông tư 08/2021/TT-BGDĐT):
 * - Chỉ hạ 1 mức đối với hạng Xuất sắc (→ Giỏi) hoặc Giỏi (→ Khá).
 * - Bị hạ khi: (1) Tổng TC học lại + học cải thiện > 5% tổng TC CTĐT, hoặc (2) Bị kỷ luật từ mức cảnh cáo trở lên.
 */
export function applyDegreeDowngrade(
  rawClassification: string,
  retakeCredits: number,
  programTotalCredits: number,
  hasDisciplineWarning: boolean,
): {
  effectiveDegree: string;
  isDowngraded: boolean;
  reasons: string[];
  maxRetakeCredits: number;
} {
  const maxRetakeCredits = Math.round(programTotalCredits * 0.05 * 100) / 100;
  const reasons: string[] = [];

  if (retakeCredits > maxRetakeCredits) {
    reasons.push(
      `Số tín chỉ học lại/cải thiện (${retakeCredits} TC) vượt quá 5% tổng CTĐT (${maxRetakeCredits} TC).`,
    );
  }
  if (hasDisciplineWarning) {
    reasons.push("Có kỷ luật từ mức cảnh cáo trở lên trong thời gian học.");
  }

  const canBeDowngraded =
    rawClassification === "Xuất sắc" || rawClassification === "Giỏi";
  const isDowngraded = canBeDowngraded && reasons.length > 0;

  let effectiveDegree = rawClassification;
  if (isDowngraded) {
    effectiveDegree = rawClassification === "Xuất sắc" ? "Giỏi" : "Khá";
  }

  return { effectiveDegree, isDowngraded, reasons, maxRetakeCredits };
}

/** Tính tổng hợp GPA hệ 4, hệ 10, tín chỉ, quỹ học lại 5% & xếp loại bằng thực tế */
export function calculateGpaSummary(
  subjects: GpaSubject[],
  options?: {
    programTotalCredits?: number;
    hasDisciplineWarning?: boolean;
    /** true = tính gộp cả các môn đang học kỳ này (isProjected); false = chỉ môn đã có điểm */
    includeProjected?: boolean;
  },
): GpaSummary {
  const programTotalCredits = Math.max(1, options?.programTotalCredits ?? 130);
  const hasDisciplineWarning = options?.hasDisciplineWarning ?? false;
  const includeProjected = options?.includeProjected ?? true;

  let totalCredits = 0;
  let countedCredits = 0;
  let passedCountedCredits = 0;
  let passedCredits = 0;
  let failedCredits = 0;
  let retakeCredits = 0;
  let weighted4 = 0;
  let weighted10 = 0;

  for (const subject of subjects) {
    if (!includeProjected && subject.isProjected) continue;

    const credits =
      Number.isFinite(subject.credits) && subject.credits > 0
        ? subject.credits
        : 0;
    if (credits === 0) continue;

    totalCredits += credits;
    const score4 = letterToScore4(subject.letter);

    if (subject.letter === "F") {
      if (subject.included) failedCredits += credits;
    } else {
      passedCredits += credits;
      if (subject.included) passedCountedCredits += credits;
    }

    // Môn đã kết thúc bị F hoặc đánh dấu học lại/cải thiện đều tính vào quỹ 5%
    if (!subject.isProjected && (subject.isRetake || subject.letter === "F")) {
      retakeCredits += credits;
    }

    if (subject.included) {
      countedCredits += credits;
      weighted4 += score4 * credits;
      const effective10 =
        subject.score10 !== null && Number.isFinite(subject.score10)
          ? subject.score10
          : letterToMidScore10(subject.letter);
      weighted10 += effective10 * credits;
    }
  }

  const gpa4 =
    countedCredits > 0
      ? Math.round((weighted4 / countedCredits) * 100) / 100
      : 0;
  const gpa10 =
    countedCredits > 0
      ? Math.round((weighted10 / countedCredits) * 100) / 100
      : 0;

  const classification =
    countedCredits > 0 ? classifyGpa4(gpa4) : "Chưa có dữ liệu";

  const { effectiveDegree, isDowngraded, reasons, maxRetakeCredits } =
    applyDegreeDowngrade(
      classification,
      retakeCredits,
      programTotalCredits,
      hasDisciplineWarning,
    );

  // Tín chỉ CTĐT tính trên các học phần có tính GPA đã qua (không đếm GDTC/GDQP)
  const remainingCredits = Math.max(0, programTotalCredits - passedCountedCredits);
  const progressPercent = Math.min(
    100,
    Math.round((passedCountedCredits / programTotalCredits) * 100),
  );

  return {
    gpa4,
    gpa10,
    totalCredits,
    countedCredits,
    passedCountedCredits,
    passedCredits,
    failedCredits,
    retakeCredits,
    classification,
    effectiveDegree,
    isDowngraded,
    downgradeReasons: reasons,
    maxRetakeCredits,
    remainingCredits,
    progressPercent,
  };
}

/** Các bậc điểm rời rạc dùng để phân bổ tín chỉ (gộp A+/A thành A vì cùng hệ 4.0) */
const DISCRETE_ALLOC_TIERS: readonly {
  letter: LetterGrade;
  min10: number;
  score4: number;
}[] = [
  { letter: "A", min10: 8.5, score4: 4.0 },
  { letter: "B+", min10: 8.0, score4: 3.5 },
  { letter: "B", min10: 7.0, score4: 3.0 },
  { letter: "C+", min10: 6.5, score4: 2.5 },
  { letter: "C", min10: 5.5, score4: 2.0 },
  { letter: "D+", min10: 5.0, score4: 1.5 },
  { letter: "D", min10: 4.0, score4: 1.0 },
];

/**
 * Quy đổi tổng điểm hệ 4 cần đạt trên `remainingCredits` thành phân bổ tín chỉ cụ thể
 * theo các phân vùng thang 10 của DUT (VD: 34 TC A ≥8.5 + 14 TC B+ ≥8.0).
 */
export function allocateRemainingCredits(
  neededPoints: number,
  remainingCredits: number,
): CreditBreakdownItem[] {
  if (remainingCredits <= 0) return [];
  const avg = neededPoints / remainingCredits;

  if (avg <= 1.0) {
    return [{ letter: "D", min10: 4.0, credits: remainingCredits }];
  }
  if (avg >= 4.0 - 1e-6) {
    return [{ letter: "A", min10: 8.5, credits: remainingCredits }];
  }

  // Tìm cặp bậc liền kề [upper, lower] bao quanh mức trung bình cần đạt
  let upper = DISCRETE_ALLOC_TIERS[0];
  let lower = DISCRETE_ALLOC_TIERS[1];
  for (let i = 0; i < DISCRETE_ALLOC_TIERS.length - 1; i++) {
    const hi = DISCRETE_ALLOC_TIERS[i];
    const lo = DISCRETE_ALLOC_TIERS[i + 1];
    if (avg <= hi.score4 + 1e-9 && avg > lo.score4 + 1e-9) {
      upper = hi;
      lower = lo;
      break;
    }
  }

  const step =
    Math.abs(remainingCredits - Math.round(remainingCredits)) > 0.01 ? 0.5 : 1;
  const rawUpper =
    (neededPoints - lower.score4 * remainingCredits) /
    (upper.score4 - lower.score4);
  const upperCredits = Math.min(
    remainingCredits,
    Math.max(0, Math.ceil((rawUpper - 1e-6) / step) * step),
  );
  const lowerCredits = Math.round((remainingCredits - upperCredits) * 10) / 10;

  const items: CreditBreakdownItem[] = [];
  if (upperCredits > 0) {
    items.push({ letter: upper.letter, min10: upper.min10, credits: upperCredits });
  }
  if (lowerCredits > 0) {
    items.push({ letter: lower.letter, min10: lower.min10, credits: lowerCredits });
  }
  return items;
}

/** Tìm bậc điểm chữ tối thiểu cần đạt tương ứng với GPA hệ 4 yêu cầu */
function minLetterForGpa4(requiredGpa4: number): LetterGrade {
  const ordered = [...DISCRETE_ALLOC_TIERS].reverse();
  for (const item of ordered) {
    if (item.score4 >= requiredGpa4 - 1e-9) return item.letter;
  }
  return "A";
}

function formatBreakdownText(breakdown: CreditBreakdownItem[]): string {
  return breakdown
    .map(
      (b) =>
        `${b.credits} TC đạt ${b.letter} (≥ ${b.min10.toFixed(1)}/10)`,
    )
    .join(" và ");
}

/**
 * Dự báo GPA cần đạt ở các tín chỉ còn lại để chạm mục tiêu GPA tích lũy.
 * Trả về phân bổ số tín chỉ cụ thể theo thang điểm DUT thay vì chỉ báo điểm trung bình hệ 4.
 * Tự loại trừ failedCredits khỏi mẫu số tương lai vì học lại môn F thay thế điểm 0.0 trong CTĐT.
 */
export function predictTargetGpa(
  currentGpa4: number,
  currentCredits: number,
  targetGpa4: number,
  remainingCredits: number,
  options?: {
    failedCredits?: number;
    isDowngraded?: boolean;
  },
): TargetPrediction {
  if (
    !Number.isFinite(targetGpa4) ||
    targetGpa4 <= 0 ||
    targetGpa4 > 4.0 ||
    !Number.isFinite(remainingCredits) ||
    remainingCredits <= 0
  ) {
    return {
      status: "invalid",
      requiredGpa4: 0,
      recommendedLetter: null,
      breakdown: [],
      message:
        remainingCredits <= 0
          ? "Bạn đã hoàn thành đủ số tín chỉ của chương trình đào tạo."
          : "Vui lòng nhập GPA mục tiêu trong khoảng 0.01 – 4.00 và số tín chỉ còn lại > 0.",
    };
  }

  const safeCurrentCredits = Math.max(0, currentCredits);
  const failedCredits = Math.min(
    safeCurrentCredits,
    Math.max(0, options?.failedCredits ?? 0),
  );
  // Các môn F (0.0) sẽ được học lại nằm trong `remainingCredits` và thay thế điểm F khi tốt nghiệp
  const effectivePassedCredits = safeCurrentCredits - failedCredits;
  const finalTotalCredits = effectivePassedCredits + remainingCredits;
  const currentPoints = currentGpa4 * safeCurrentCredits;

  const neededPoints = targetGpa4 * finalTotalCredits - currentPoints;
  const required = neededPoints / remainingCredits;
  const rounded = Math.round(required * 100) / 100;

  if (rounded <= 0) {
    const breakdown = allocateRemainingCredits(remainingCredits * 1.0, remainingCredits);
    return {
      status: "achieved",
      requiredGpa4: 0,
      recommendedLetter: "D",
      breakdown,
      message: `Bạn đã vượt xa mục tiêu ${targetGpa4.toFixed(2)}. Chỉ cần qua môn (≥ 4.0/10 — điểm D) ở ${remainingCredits} TC còn lại là chắc chắn đạt.`,
    };
  }

  if (rounded > 4.0) {
    const maxPossible =
      Math.round(
        ((currentPoints + 4.0 * remainingCredits) / finalTotalCredits) * 100,
      ) / 100;
    return {
      status: "impossible",
      requiredGpa4: rounded,
      recommendedLetter: null,
      breakdown: [{ letter: "A", min10: 8.5, credits: remainingCredits }],
      message: `Cần trung bình ${rounded.toFixed(2)}/4.0 (vượt mức tối đa 4.0). Ngay cả khi đạt toàn điểm A (≥ 8.5/10) cho cả ${remainingCredits} TC còn lại, GPA tối đa đạt được là ${maxPossible.toFixed(2)} — hãy dùng tab Tư vấn học cải thiện để kéo thêm điểm.`,
    };
  }

  const breakdown = allocateRemainingCredits(neededPoints, remainingCredits);
  const recommendedLetter = minLetterForGpa4(rounded);
  const breakdownText = formatBreakdownText(breakdown);
  const allSameTier = breakdown.length === 1;
  const failedNote =
    failedCredits > 0
      ? ` (Đã tính học lại ${failedCredits} TC điểm F trong ${remainingCredits} TC còn lại.)`
      : "";
  const downgradeNote =
    options?.isDowngraded && targetGpa4 >= 3.2
      ? " Lưu ý: bằng đang bị hạ 1 bậc do vượt quỹ 5% hoặc kỷ luật."
      : "";

  const message = allSameTier
    ? `Chỉ cần ${breakdownText} cho ${remainingCredits} TC còn lại (TB ~${rounded.toFixed(2)}/4.0).${failedNote}${downgradeNote}`
    : `Cần ${breakdownText} trong ${remainingCredits} TC còn lại (TB ~${rounded.toFixed(2)}/4.0 — không cần đạt toàn bộ điểm A).${failedNote}${downgradeNote}`;

  return {
    status: "possible",
    requiredGpa4: rounded,
    recommendedLetter,
    breakdown,
    message,
  };
}

/**
 * Thuật toán 0/1 Knapsack tối ưu chọn môn CŨ nên học cải thiện trong đúng Quỹ 5% an toàn còn lại,
 * tính trên nền GPA tích lũy ĐÃ GỘP cả các môn đang học kỳ này (isProjected) để có dữ liệu mới nhất.
 * KHÔNG gợi ý "học lại" các môn đang học kỳ này.
 */
export function adviseRetakes(
  subjects: GpaSubject[],
  targetGpa4: number,
  programTotalCredits: number,
  assumedLetter: LetterGrade = "A",
  options?: { maxCredits?: number; excludeNameContains?: string },
): RetakeAdviceResult {
  const summary = calculateGpaSummary(subjects, {
    programTotalCredits,
    includeProjected: true,
  });
  const includedProjectedCount = subjects.filter(
    (s) => s.isProjected && s.included && s.credits > 0,
  ).length;
  const assumedScore4 = letterToScore4(assumedLetter);
  const excludeTerm = options?.excludeNameContains?.trim().toLocaleLowerCase() ?? "";
  // Môn F học lại là bắt buộc: không ăn quỹ 5% cải thiện, nhưng vẫn tính vào tổng
  // số TC học lại để cảnh báo hạ bậc. Chỉ môn ĐÃ ĐẠT mới tiêu quỹ an toàn.
  const priorImprovementCredits = subjects.reduce(
    (sum, s) =>
      sum +
      (!s.isProjected &&
      s.included &&
      s.credits > 0 &&
      s.isRetake &&
      s.letter !== "F"
        ? s.credits
        : 0),
    0,
  );
  const remainingSafeBudget = Math.max(
    0,
    Math.round((summary.maxRetakeCredits - priorImprovementCredits) * 100) / 100,
  );

  // Chỉ xét các môn ĐÃ CÓ ĐIỂM (không gợi ý học lại môn đang học kỳ này)
  const allCandidates: RetakeCandidate[] = [];
  for (const subject of subjects) {
    if (subject.isProjected || !subject.included || subject.credits <= 0) continue;
    if (excludeTerm && subject.name.toLocaleLowerCase().includes(excludeTerm)) continue;
    const currentScore4 = letterToScore4(subject.letter);
    if (currentScore4 >= assumedScore4) continue;

    const deltaPoints = (assumedScore4 - currentScore4) * subject.credits;
    const gpaGain =
      summary.countedCredits > 0 ? deltaPoints / summary.countedCredits : 0;

    allCandidates.push({
      subject,
      currentScore4,
      assumedScore4,
      gpaGain: Math.round(gpaGain * 1000) / 1000,
      gainPerCredit:
        Math.round((gpaGain / subject.credits) * 1000) / 1000,
    });
  }

  allCandidates.sort(
    (a, b) => b.gpaGain - a.gpaGain || b.gainPerCredit - a.gainPerCredit,
  );

  if (summary.countedCredits === 0 || allCandidates.length === 0) {
    const requiredBefore =
      summary.remainingCredits > 0
        ? predictTargetGpa(
            summary.gpa4,
            summary.countedCredits,
            targetGpa4,
            summary.remainingCredits,
            { failedCredits: summary.failedCredits },
          )
        : null;
    return {
      recommended: [],
      allCandidates,
      recommendedCredits: 0,
      baselineGpa4: summary.gpa4,
      projectedGpa4: summary.gpa4,
      reachesTarget: summary.gpa4 >= targetGpa4,
      remainingSafeBudget,
      includedProjectedCount,
      remainingCredits: summary.remainingCredits,
      requiredRemainingBefore: requiredBefore,
      requiredRemainingAfter: requiredBefore,
      summaryMessage:
        summary.gpa4 >= targetGpa4
          ? `GPA${includedProjectedCount > 0 ? " dự kiến (+kỳ này)" : " hiện tại"} (${summary.gpa4.toFixed(2)}) đã đạt mục tiêu ${targetGpa4.toFixed(2)}.`
          : "Không có môn đã học nào thấp hơn mức điểm cải thiện giả định.",
    };
  }

  // Quy đổi trọng lượng tín chỉ sang bước 0.5 TC để giải 0/1 Knapsack chính xác bằng DP
  const requestedCapacity =
    options?.maxCredits !== undefined
      ? Math.floor(options.maxCredits * 2 + 1e-6)
      : Infinity;
  const capacity = Math.min(
    Math.floor(remainingSafeBudget * 2 + 1e-6),
    requestedCapacity,
  );
  const pool = allCandidates.filter(
    (c) =>
      // Môn đã đánh dấu học lại/F đã nằm trong retakeCredits → chi phí thêm vào quỹ = 0
      c.subject.isRetake ||
      c.subject.letter === "F" ||
      Math.round(c.subject.credits * 2) <= capacity,
  );

  const n = pool.length;
  // dp[w] = tổng điểm hệ 4 tăng thêm lớn nhất với sức chứa w (đơn vị 0.5 TC)
  const dp = new Array<number>(capacity + 1).fill(0);
  const take: boolean[][] = Array.from({ length: n }, () =>
    new Array<boolean>(capacity + 1).fill(false),
  );

  for (let i = 0; i < n; i++) {
    const item = pool[i];
    const extraWeight =
      item.subject.isRetake || item.subject.letter === "F"
        ? 0
        : Math.round(item.subject.credits * 2);
    const val = (item.assumedScore4 - item.currentScore4) * item.subject.credits;

    for (let w = capacity; w >= extraWeight; w--) {
      if (dp[w - extraWeight] + val > dp[w] + 1e-9) {
        dp[w] = dp[w - extraWeight] + val;
        take[i][w] = true;
      }
    }
  }

  const neededPoints = Math.max(
    0,
    (targetGpa4 - summary.gpa4) * summary.countedCredits,
  );

  // Chọn sức chứa NHỎ NHẤT đạt đủ mục tiêu; nếu không đủ thì chọn sức chứa cho mức tăng lớn nhất
  let chosenW = capacity;
  let reachesTarget = false;
  for (let w = 0; w <= capacity; w++) {
    if (dp[w] + 1e-6 >= neededPoints) {
      chosenW = w;
      reachesTarget = true;
      break;
    }
  }
  if (!reachesTarget) {
    let bestVal = -1;
    for (let w = 0; w <= capacity; w++) {
      if (dp[w] > bestVal + 1e-9) {
        bestVal = dp[w];
        chosenW = w;
      }
    }
  }

  // Truy vết bộ môn tối ưu
  const recommended: RetakeCandidate[] = [];
  let curW = chosenW;
  for (let i = n - 1; i >= 0; i--) {
    if (take[i][curW]) {
      const item = pool[i];
      recommended.push(item);
      const extraWeight =
        item.subject.isRetake || item.subject.letter === "F"
          ? 0
          : Math.round(item.subject.credits * 2);
      curW -= extraWeight;
    }
  }
  recommended.reverse();

  const recommendedCredits = recommended.reduce(
    (sum, r) => sum + r.subject.credits,
    0,
  );
  const totalGainPoints = recommended.reduce(
    (sum, r) => sum + (r.assumedScore4 - r.currentScore4) * r.subject.credits,
    0,
  );
  const projectedGpa4 =
    Math.round(
      (summary.gpa4 + totalGainPoints / summary.countedCredits) * 100,
    ) / 100;

  // Liên kết với số tín chỉ còn lại của CTĐT để thấy mức giảm áp lực điểm ở các kỳ tới
  const requiredRemainingBefore =
    summary.remainingCredits > 0
      ? predictTargetGpa(
          summary.gpa4,
          summary.countedCredits,
          targetGpa4,
          summary.remainingCredits,
          { failedCredits: summary.failedCredits },
        )
      : null;

  // Khi học cải thiện môn cũ (không phải F), tổng điểm tích lũy hiện tại tăng thêm `totalGainPoints`
  // (Môn F sau khi học lại đã được tính vào remainingCredits ở mẫu số tốt nghiệp)
  const nonFailGainPoints = recommended.reduce(
    (sum, r) =>
      r.subject.letter === "F"
        ? sum
        : sum + (r.assumedScore4 - r.currentScore4) * r.subject.credits,
    0,
  );
  const gpaWithNonFailRetakes =
    summary.gpa4 + nonFailGainPoints / summary.countedCredits;
  const requiredRemainingAfter =
    summary.remainingCredits > 0
      ? predictTargetGpa(
          gpaWithNonFailRetakes,
          summary.countedCredits,
          targetGpa4,
          summary.remainingCredits,
          { failedCredits: summary.failedCredits },
        )
      : null;

  const baseLabel =
    includedProjectedCount > 0
      ? `GPA dự kiến (đã gộp ${includedProjectedCount} môn kỳ này)`
      : "GPA hiện tại";

  let summaryMessage: string;
  if (summary.gpa4 >= targetGpa4) {
    summaryMessage = `${baseLabel} (${summary.gpa4.toFixed(2)}) đã đạt mục tiêu ${targetGpa4.toFixed(2)}. Không cần học cải thiện thêm.`;
  } else if (remainingSafeBudget <= 0 && recommended.length === 0) {
    summaryMessage = `Quỹ học lại/cải thiện an toàn 5% (${summary.maxRetakeCredits} TC) đã hết — học cải thiện thêm sẽ bị hạ bậc bằng tốt nghiệp.`;
  } else if (reachesTarget) {
    summaryMessage = `Dựa trên ${baseLabel} (${summary.gpa4.toFixed(2)}), chỉ cần cải thiện ${recommended.length} môn cũ (${recommendedCredits} TC, an toàn trong quỹ 5%) lên ${assumedLetter} để kéo GPA → ${projectedGpa4.toFixed(2)}.`;
  } else {
    summaryMessage = `Trong quỹ 5% còn lại (${remainingSafeBudget} TC), tổ hợp tối ưu ${recommended.length} môn cũ (${recommendedCredits} TC) kéo ${baseLabel} từ ${summary.gpa4.toFixed(2)} → ${projectedGpa4.toFixed(2)}.`;
  }

  return {
    recommended,
    allCandidates,
    recommendedCredits,
    baselineGpa4: summary.gpa4,
    projectedGpa4,
    reachesTarget,
    remainingSafeBudget,
    includedProjectedCount,
    remainingCredits: summary.remainingCredits,
    requiredRemainingBefore,
    requiredRemainingAfter,
    summaryMessage,
  };
}

const DEGREE_RANK: Record<string, number> = {
  Kém: 0,
  Yếu: 1,
  "Trung bình": 2,
  Khá: 3,
  Giỏi: 4,
  "Xuất sắc": 5,
};

function degreeRank(label: string): number {
  return DEGREE_RANK[label] ?? -1;
}

/** Các mốc xếp loại tốt nghiệp cần mô phỏng kịch bản */
const SCENARIO_TARGETS: readonly { label: string; gpa4: number }[] = [
  { label: "Xuất sắc", gpa4: 3.6 },
  { label: "Giỏi", gpa4: 3.2 },
  { label: "Khá", gpa4: 2.5 },
];

/**
 * Mô phỏng 2 kịch bản cho từng mốc xếp loại bằng tốt nghiệp:
 * - `best`: kỳ này đạt mức giả định tối ưu + học cải thiện tối đa trong quỹ 5% +
 *   toàn bộ tín chỉ còn lại đạt A (≥ 8.5/10) → xem trần GPA có thể đạt.
 * - `safe`: kỳ này giữ nguyên điểm dự kiến + học cải thiện tối đa trong quỹ 5% +
 *   phân bổ tín chỉ còn lại theo phân vùng DUT vừa đủ chạm mốc.
 *
 * Môn F không tiêu quỹ 5% (bắt buộc học lại) nhưng vẫn cộng vào tổng TC học lại
 * để xét quy chế hạ bậc bằng.
 */
export function computeGraduationScenarios(
  subjects: GpaSubject[],
  programTotalCredits: number,
  options?: {
    hasDisciplineWarning?: boolean;
    assumedRetakeLetter?: LetterGrade;
    /** Giới hạn TC học lại cho kịch bản; mặc định 9 TC như trước */
    maxRetakeCredits?: number;
    excludeNameContains?: string;
  },
): GraduationScenarios {
  const programCredits = Math.max(1, programTotalCredits);
  const assumedLetter = options?.assumedRetakeLetter ?? "A";
  const assumedScore4 = letterToScore4(assumedLetter);
  const hasDisciplineWarning = options?.hasDisciplineWarning ?? false;

  const projectedSummary = calculateGpaSummary(subjects, {
    programTotalCredits: programCredits,
    includeProjected: true,
  });

  // Lấy tổ hợp học cải thiện cho lợi ích lớn nhất: mục tiêu 4.0 không thể đạt
  // bằng học lại nên Knapsack sẽ chọn tổ hợp tăng điểm tối đa trong quỹ 5%.
  const maxAdvice = adviseRetakes(subjects, 4.0, programCredits, assumedLetter, {
    maxCredits: options?.maxRetakeCredits,
    excludeNameContains: options?.excludeNameContains,
  });

  const improvementGain = maxAdvice.recommended.reduce(
    (sum, r) =>
      r.subject.letter === "F"
        ? sum
        : sum + (r.assumedScore4 - r.currentScore4) * r.subject.credits,
    0,
  );

  // Tín chỉ học lại mới (chưa từng đánh dấu) làm tăng tổng TC học lại để xét hạ bậc
  const newImprovementCredits = maxAdvice.recommended.reduce(
    (sum, r) =>
      r.subject.letter === "F" || r.subject.isRetake
        ? sum
        : sum + r.subject.credits,
    0,
  );
  const totalRetakeCredits =
    Math.round((projectedSummary.retakeCredits + newImprovementCredits) * 100) /
    100;
  const excessRetakeCredits =
    Math.round(
      Math.max(0, totalRetakeCredits - projectedSummary.maxRetakeCredits) * 100,
    ) / 100;

  const projectedIncluded = subjects.filter(
    (s) => s.isProjected && s.included && s.credits > 0,
  );
  const projectedCredits = projectedIncluded.reduce(
    (sum, s) => sum + s.credits,
    0,
  );
  const projectedUpgradeGain = projectedIncluded.reduce(
    (sum, s) =>
      sum +
      Math.max(0, assumedScore4 - letterToScore4(s.letter)) * s.credits,
    0,
  );

  // Điểm hệ 4 tích lũy thực tế (chưa gộp kỳ này) + điểm cải thiện môn cũ
  const actualPoints = subjects.reduce(
    (sum, s) =>
      s.included && s.credits > 0 && !s.isProjected
        ? sum + letterToScore4(s.letter) * s.credits
        : sum,
    0,
  );
  // Kỳ này: giữ nguyên điểm dự kiến cho kịch bản sàn, nâng lên mức giả định cho kịch bản tốt nhất
  const projectedPointsAsIs = projectedIncluded.reduce(
    (sum, s) => sum + letterToScore4(s.letter) * s.credits,
    0,
  );
  const safeBasePoints = actualPoints + projectedPointsAsIs + improvementGain;
  const bestBasePoints = safeBasePoints + projectedUpgradeGain;

  // Tín chỉ còn lại sau khi đã trừ kỳ này (đã bao gồm chỗ học lại môn F)
  const futureCredits = Math.max(
    0,
    Math.round((programCredits - projectedSummary.passedCountedCredits) * 100) /
      100,
  );

  const buildScenario = (
    targetGpa4: number,
    targetLabel: string,
    variant: "best" | "safe",
  ): ScenarioResult => {
    const basePoints = variant === "best" ? bestBasePoints : safeBasePoints;

    let gpa4: number;
    let futureBreakdown: CreditBreakdownItem[];
    let requiredFutureGpa4: number | null;

    if (variant === "best") {
      const futurePoints = futureCredits * 4.0;
      gpa4 = (basePoints + futurePoints) / programCredits;
      futureBreakdown =
        futureCredits > 0
          ? [{ letter: "A", min10: 8.5, credits: futureCredits }]
          : [];
      requiredFutureGpa4 = futureCredits > 0 ? 4.0 : null;
    } else if (futureCredits <= 0) {
      gpa4 = basePoints / programCredits;
      futureBreakdown = [];
      requiredFutureGpa4 = null;
    } else {
      const neededPoints = targetGpa4 * programCredits - basePoints;
      if (neededPoints <= 0) {
        gpa4 = basePoints / programCredits;
        futureBreakdown = allocateRemainingCredits(
          futureCredits * 1.0,
          futureCredits,
        );
        requiredFutureGpa4 = 0;
      } else {
        const required = neededPoints / futureCredits;
        const cappedFuturePoints = Math.min(neededPoints, futureCredits * 4.0);
        gpa4 = (basePoints + cappedFuturePoints) / programCredits;
        futureBreakdown = allocateRemainingCredits(neededPoints, futureCredits);
        requiredFutureGpa4 = Math.round(required * 100) / 100;
      }
    }

    gpa4 = Math.round(Math.max(0, Math.min(4.0, gpa4)) * 100) / 100;
    const classification = classifyGpa4(gpa4);
    const downgrade = applyDegreeDowngrade(
      classification,
      totalRetakeCredits,
      programCredits,
      hasDisciplineWarning,
    );

    return {
      gpa4,
      classification,
      effectiveDegree: downgrade.effectiveDegree,
      downgraded: downgrade.isDowngraded,
      reachesTarget:
        degreeRank(downgrade.effectiveDegree) >= degreeRank(targetLabel),
      retakeCredits: totalRetakeCredits,
      excessRetakeCredits,
      futureBreakdown,
      requiredFutureGpa4,
    };
  };

  const rows: ScenarioTargetRow[] = SCENARIO_TARGETS.map((target) => ({
    targetLabel: target.label,
    targetGpa4: target.gpa4,
    best: buildScenario(target.gpa4, target.label, "best"),
    safe: buildScenario(target.gpa4, target.label, "safe"),
  }));

  const topBest = rows[0]?.best;
  let warning: string | null = null;
  if (excessRetakeCredits > 0) {
    warning = `Tổng tín chỉ học lại/cải thiện (${totalRetakeCredits} TC) vượt quỹ 5% (${projectedSummary.maxRetakeCredits} TC) — bằng sẽ bị hạ 1 bậc.`;
  } else if (topBest && !topBest.reachesTarget) {
    warning = `Ngay cả khi toàn bộ ${futureCredits} TC còn lại đạt A, GPA cao nhất chỉ là ${topBest.gpa4.toFixed(2)} (${topBest.effectiveDegree}) — không chạm được mốc Xuất sắc.`;
  }

  return {
    rows,
    assumedRetakeLetter: assumedLetter,
    projectedCredits,
    futureCredits,
    maxRetakeCredits: projectedSummary.maxRetakeCredits,
    usedRetakeCredits: totalRetakeCredits,
    warning,
  };
}

/** Thống kê GPA & số tín chỉ theo từng học kỳ (sắp xếp theo thứ tự thời gian tăng dần) */
export function computeSemesterStats(subjects: GpaSubject[]): SemesterStat[] {
  const map = new Map<string, GpaSubject[]>();
  for (const s of subjects) {
    if (!s.semester || !s.included || s.credits <= 0) continue;
    const list = map.get(s.semester) ?? [];
    list.push(s);
    map.set(s.semester, list);
  }

  const parseSemKey = (sem: string): number => {
    const m = sem.match(/^(\d+)\/(\d{4})/);
    if (!m) return 0;
    return parseInt(m[2], 10) * 10 + parseInt(m[1], 10);
  };

  return Array.from(map.entries())
    .sort(([a], [b]) => parseSemKey(a) - parseSemKey(b))
    .map(([semester, list]) => {
      const credits = list.reduce((sum, s) => sum + s.credits, 0);
      const weighted = list.reduce(
        (sum, s) => sum + letterToScore4(s.letter) * s.credits,
        0,
      );
      return {
        semester,
        gpa4: credits > 0 ? Math.round((weighted / credits) * 100) / 100 : 0,
        credits,
        subjectCount: list.length,
        hasProjected: list.some((s) => s.isProjected),
      };
    });
}

/** Thống kê phân bố số môn theo từng bậc điểm chữ (A+ → F) */
export function computeGradeDistribution(
  subjects: GpaSubject[],
): { letter: LetterGrade; count: number; percent: number }[] {
  const counted = subjects.filter((s) => s.included && s.credits > 0);
  const total = counted.length;
  const counts = new Map<LetterGrade, number>();
  for (const s of counted) {
    counts.set(s.letter, (counts.get(s.letter) ?? 0) + 1);
  }

  return LETTER_GRADES.map((letter) => {
    const count = counts.get(letter) ?? 0;
    return {
      letter,
      count,
      percent: total > 0 ? Math.round((count / total) * 100) : 0,
    };
  });
}
