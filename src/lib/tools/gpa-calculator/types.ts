export type LetterGrade = "A+" | "A" | "B+" | "B" | "C+" | "C" | "D+" | "D" | "F";

export interface GpaSubject {
  id: string;
  code?: string;
  /** Học kỳ lấy từ bảng điểm sv.dut.udn.vn, VD: "2/2025-2026" */
  semester?: string;
  name: string;
  credits: number;
  /** Điểm hệ 10 (0..10), có thể null nếu người dùng chỉ chọn điểm chữ */
  score10: number | null;
  /** Điểm chữ theo chuẩn DUT */
  letter: LetterGrade;
  /** Có tính vào GPA tích lũy hay không (false cho GDTC, GDQP...) */
  included: boolean;
  /** Đánh dấu học phần đã từng học lại hoặc học cải thiện (tính vào quỹ 5% hạ bậc bằng DUT) */
  isRetake?: boolean;
}

/** Môn đang học chưa có điểm tổng kết (dùng cho What-If Simulator) */
export interface InProgressSubject {
  id: string;
  code?: string;
  semester?: string;
  name: string;
  credits: number;
  projectedLetter: LetterGrade;
}

export interface GpaSummary {
  gpa4: number;
  gpa10: number;
  totalCredits: number;
  countedCredits: number;
  passedCredits: number;
  failedCredits: number;
  retakeCredits: number;
  /** Xếp loại thuần theo điểm GPA thang 4 */
  classification: string;
  /** Xếp loại bằng tốt nghiệp thực tế sau khi xét quy định hạ bậc DUT (5% + kỷ luật) */
  effectiveDegree: string;
  /** Có bị hạ bậc bằng tốt nghiệp hay không */
  isDowngraded: boolean;
  downgradeReasons: string[];
  /** Quỹ tín chỉ học lại/cải thiện tối đa (5% tổng TC CTĐT) */
  maxRetakeCredits: number;
  /** Tín chỉ còn lại để hoàn thành CTĐT */
  remainingCredits: number;
  /** Phần trăm hoàn thành CTĐT */
  progressPercent: number;
}

export interface TargetPrediction {
  status: "achieved" | "possible" | "impossible" | "invalid";
  requiredGpa4: number;
  recommendedLetter: LetterGrade | null;
  message: string;
}

export interface RetakeCandidate {
  subject: GpaSubject;
  currentScore4: number;
  assumedScore4: number;
  /** Mức tăng GPA tích lũy nếu cải thiện môn này lên assumedLetter */
  gpaGain: number;
  /** Hiệu quả tăng GPA trên mỗi tín chỉ */
  gainPerCredit: number;
}

export interface RetakeAdviceResult {
  /** Danh sách tối ưu (Knapsack 0/1) nằm trọn trong quỹ 5% an toàn còn lại */
  recommended: RetakeCandidate[];
  /** Toàn bộ các môn có thể cải thiện xếp theo hiệu quả giảm dần */
  allCandidates: RetakeCandidate[];
  recommendedCredits: number;
  projectedGpa4: number;
  reachesTarget: boolean;
  remainingSafeBudget: number;
  summaryMessage: string;
}

export interface SemesterStat {
  semester: string;
  gpa4: number;
  credits: number;
  subjectCount: number;
}

export interface ParseGradesResult {
  subjects: GpaSubject[];
  inProgress: InProgressSubject[];
  warnings: string[];
  /** Số môn trùng do ảnh chụp gối lên nhau (bỏ qua, không tính học lại) */
  skippedDuplicates: number;
  /** Số môn học lại / cải thiện thực sự (tính vào quỹ 5%) */
  mergedRetakes: number;
  skippedUngraded: number;
}
