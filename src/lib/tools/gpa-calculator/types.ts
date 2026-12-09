export type LetterGrade = "A+" | "A" | "B+" | "B" | "C+" | "C" | "D+" | "D" | "F";

export interface GpaSubject {
  id: string;
  code?: string;
  name: string;
  credits: number;
  /** Điểm hệ 10 (0..10), có thể null nếu người dùng chỉ chọn điểm chữ */
  score10: number | null;
  /** Điểm chữ theo chuẩn DUT */
  letter: LetterGrade;
  /** Có tính vào GPA tích lũy hay không (false cho GDTC, GDQP...) */
  included: boolean;
}

export interface GpaSummary {
  gpa4: number;
  gpa10: number;
  totalCredits: number;
  countedCredits: number;
  passedCredits: number;
  classification: string;
}

export interface TargetPrediction {
  status: "achieved" | "possible" | "impossible" | "invalid";
  requiredGpa4: number;
  recommendedLetter: LetterGrade | null;
  message: string;
}

export interface ParseGradesResult {
  subjects: GpaSubject[];
  warnings: string[];
  mergedRetakes: number;
  skippedUngraded: number;
}
