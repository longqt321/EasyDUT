import type {
  GpaSubject,
  GpaSummary,
  LetterGrade,
  TargetPrediction,
} from "./types";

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

/** Tính tổng hợp GPA hệ 4, hệ 10, tín chỉ & xếp loại */
export function calculateGpaSummary(subjects: GpaSubject[]): GpaSummary {
  let totalCredits = 0;
  let countedCredits = 0;
  let passedCredits = 0;
  let weighted4 = 0;
  let weighted10 = 0;

  for (const subject of subjects) {
    const credits = Number.isFinite(subject.credits) && subject.credits > 0
      ? subject.credits
      : 0;
    if (credits === 0) continue;

    totalCredits += credits;
    const score4 = letterToScore4(subject.letter);
    if (subject.letter !== "F") {
      passedCredits += credits;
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

  return {
    gpa4,
    gpa10,
    totalCredits,
    countedCredits,
    passedCredits,
    classification: countedCredits > 0 ? classifyGpa4(gpa4) : "Chưa có dữ liệu",
  };
}

/** Tìm bậc điểm chữ tối thiểu cần đạt tương ứng với GPA hệ 4 yêu cầu */
function minLetterForGpa4(requiredGpa4: number): LetterGrade {
  const ordered = [...DUT_GRADE_SCALE].reverse(); // F -> A
  for (const item of ordered) {
    if (item.score4 >= requiredGpa4) return item.letter;
  }
  return "A";
}

/**
 * Dự báo GPA trung bình cần đạt ở các tín chỉ còn lại để chạm mục tiêu GPA tích lũy.
 */
export function predictTargetGpa(
  currentGpa4: number,
  currentCredits: number,
  targetGpa4: number,
  remainingCredits: number,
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
      message:
        "Vui lòng nhập GPA mục tiêu trong khoảng 0.01 – 4.00 và số tín chỉ còn lại > 0.",
    };
  }

  const safeCurrentCredits = Math.max(0, currentCredits);
  const totalCredits = safeCurrentCredits + remainingCredits;
  const required =
    (targetGpa4 * totalCredits - currentGpa4 * safeCurrentCredits) /
    remainingCredits;
  const rounded = Math.round(required * 100) / 100;

  if (rounded <= 0) {
    return {
      status: "achieved",
      requiredGpa4: 0,
      recommendedLetter: "D",
      message: `Bạn đã vượt xa mục tiêu ${targetGpa4.toFixed(2)}. Chỉ cần qua môn các tín chỉ còn lại là chắc chắn đạt.`,
    };
  }

  if (rounded > 4.0) {
    const maxPossible =
      Math.round(
        ((currentGpa4 * safeCurrentCredits + 4.0 * remainingCredits) /
          totalCredits) *
          100,
      ) / 100;
    return {
      status: "impossible",
      requiredGpa4: rounded,
      recommendedLetter: null,
      message: `Cần trung bình ${rounded.toFixed(2)}/4.0 (vượt mức tối đa 4.0). Ngay cả khi đạt toàn điểm A ở ${remainingCredits} TC còn lại, GPA tối đa đạt được là ${maxPossible.toFixed(2)} — bạn cần học cải thiện thêm môn điểm thấp.`,
    };
  }

  const recommendedLetter = minLetterForGpa4(rounded);
  return {
    status: "possible",
    requiredGpa4: rounded,
    recommendedLetter,
    message: `Cần đạt trung bình tối thiểu ${rounded.toFixed(2)}/4.0 (tương đương mức điểm ${recommendedLetter} trở lên) cho ${remainingCredits} tín chỉ còn lại.`,
  };
}
