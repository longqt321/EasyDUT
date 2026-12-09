export type LetterGrade = "A+" | "A" | "B+" | "B" | "C+" | "C" | "D+" | "D" | "F";

export interface GpaSubject {
  id: string;
  code?: string;
  /** Học kỳ lấy từ bảng điểm sv.dut.udn.vn, VD: "2/2025-2026" */
  semester?: string;
  name: string;
  credits: number;
  /** Điểm hệ 10 (0..10), có thể null nếu người dùng chỉ chọn điểm chữ hoặc môn đang học */
  score10: number | null;
  /** Điểm chữ theo chuẩn DUT (hoặc điểm dự kiến nếu isProjected = true) */
  letter: LetterGrade;
  /** Có tính vào GPA tích lũy hay không (false cho GDTC, GDQP...) */
  included: boolean;
  /** Đánh dấu học phần đã từng học lại hoặc học cải thiện (tính vào quỹ 5% hạ bậc bằng DUT) */
  isRetake?: boolean;
  /** Đánh dấu học phần đang học kỳ này chưa có điểm tổng kết (dùng điểm dự kiến) */
  isProjected?: boolean;
}

export interface GpaSummary {
  gpa4: number;
  gpa10: number;
  totalCredits: number;
  countedCredits: number;
  /** Số tín chỉ đã qua (tính GPA, không tính môn F hay môn điều kiện không tính GPA) */
  passedCountedCredits: number;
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

export interface CreditBreakdownItem {
  letter: LetterGrade;
  min10: number;
  credits: number;
}

export interface TargetPrediction {
  status: "achieved" | "possible" | "impossible" | "invalid";
  requiredGpa4: number;
  recommendedLetter: LetterGrade | null;
  /** Phân bổ số tín chỉ cụ thể theo thang điểm DUT (VD: 34 TC A + 14 TC B+) */
  breakdown: CreditBreakdownItem[];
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
  /** Toàn bộ các môn cũ có thể cải thiện xếp theo hiệu quả giảm dần */
  allCandidates: RetakeCandidate[];
  recommendedCredits: number;
  baselineGpa4: number;
  projectedGpa4: number;
  reachesTarget: boolean;
  remainingSafeBudget: number;
  includedProjectedCount: number;
  /** Áp lực điểm trung bình cho các TC còn lại TRƯỚC và SAU khi học cải thiện tổ hợp gợi ý */
  remainingCredits: number;
  requiredRemainingBefore: TargetPrediction | null;
  requiredRemainingAfter: TargetPrediction | null;
  summaryMessage: string;
}

/** Một kịch bản GPA tốt nhất hoặc sàn an toàn cho một mốc xếp loại */
export interface ScenarioResult {
  /** GPA hệ 4 dự kiến đạt được trong kịch bản */
  gpa4: number;
  /** Xếp loại thô theo GPA hệ 4 (trước khi hạ bậc) */
  classification: string;
  /** Bằng thực tế sau quy chế hạ bậc (5% + kỷ luật) */
  effectiveDegree: string;
  /** GPA thô đạt mốc nhưng bằng bị hạ 1 bậc */
  downgraded: boolean;
  /** Có chạm đúng mốc xếp loại đang xét (theo bằng thực tế) hay không */
  reachesTarget: boolean;
  /** Tổng tín chỉ học lại/cải thiện dùng trong kịch bản (không gồm môn F bắt buộc) */
  retakeCredits: number;
  /** Số tín chỉ học lại vượt quỹ 5% an toàn (càng lớn càng chắc bị hạ bậc) */
  excessRetakeCredits: number;
  /** Phân bổ điểm cần đạt ở các tín chỉ còn lại (sau khi trừ kỳ này) */
  futureBreakdown: CreditBreakdownItem[];
  /** Điểm TB hệ 4 cần đạt ở các tín chỉ còn lại (null nếu không cần/không thể) */
  requiredFutureGpa4: number | null;
}

export interface ScenarioTargetRow {
  targetLabel: string;
  targetGpa4: number;
  best: ScenarioResult;
  safe: ScenarioResult;
}

export interface GraduationScenarios {
  rows: ScenarioTargetRow[];
  assumedRetakeLetter: LetterGrade;
  /** Tổng tín chỉ kỳ này đang dùng điểm dự kiến */
  projectedCredits: number;
  /** Tổng tín chỉ còn lại sau khi đã tính kỳ này */
  futureCredits: number;
  /** Tín chỉ học lại tối đa được phép mà không bị hạ bậc */
  maxRetakeCredits: number;
  /** Tín chỉ học lại đã dùng khi tính kịch bản */
  usedRetakeCredits: number;
  /** Cảnh báo chung (vượt quỹ 5%, không thể đạt mốc...) */
  warning: string | null;
}

export interface SemesterStat {
  semester: string;
  gpa4: number;
  credits: number;
  subjectCount: number;
  hasProjected?: boolean;
}

export interface ParseGradesResult {
  subjects: GpaSubject[];
  warnings: string[];
  /** Số môn trùng do ảnh chụp gối lên nhau (bỏ qua, không tính học lại) */
  skippedDuplicates: number;
  /** Số môn học lại / cải thiện thực sự (tính vào quỹ 5%) */
  mergedRetakes: number;
  /** Số môn đang học kỳ này (chưa có điểm) được gộp vào danh sách ở trạng thái dự kiến */
  projectedCount: number;
  skippedZeroCredits: number;
}
