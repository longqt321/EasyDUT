"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { adviseRetakes } from "@/lib/tools/gpa-calculator/engine";
import type {
  GpaSubject,
  LetterGrade,
} from "@/lib/tools/gpa-calculator/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { GraduationScenarioPanel } from "./graduation-scenario-panel";

interface RetakeAdvisorPanelProps {
  subjects: GpaSubject[];
  targetGpa: number;
  programTotalCredits: number;
  hasDisciplineWarning?: boolean;
}

const ASSUMED_OPTIONS: { letter: LetterGrade; label: string }[] = [
  { letter: "A", label: "Giả định lên A (4.0)" },
  { letter: "B+", label: "Giả định lên B+ (3.5)" },
  { letter: "B", label: "Giả định lên B (3.0)" },
];

export function RetakeAdvisorPanel({
  subjects,
  targetGpa,
  programTotalCredits,
  hasDisciplineWarning,
}: RetakeAdvisorPanelProps) {
  const [assumedLetter, setAssumedLetter] = useState<LetterGrade>("A");
  const [maxCredits, setMaxCredits] = useState("9");
  const [excludedTerm, setExcludedTerm] = useState("");

  const advice = useMemo(
    () =>
      adviseRetakes(subjects, targetGpa, programTotalCredits, assumedLetter, {
        maxCredits: Number(maxCredits) || 9,
        excludeNameContains: excludedTerm,
      }),
    [subjects, targetGpa, programTotalCredits, assumedLetter, maxCredits, excludedTerm],
  );

  const recommendedIds = useMemo(
    () => new Set(advice.recommended.map((r) => r.subject.id)),
    [advice.recommended],
  );

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="size-4 text-primary" />
              Tư vấn môn nên học cải thiện (tối ưu trong quỹ 5% an toàn)
            </CardTitle>
          </div>
          <div className="flex flex-wrap items-end gap-3 text-xs">
            <div className="space-y-1">
              <label htmlFor="retake-max-credits" className="text-muted-foreground">
                Tối đa (TC)
              </label>
              <Input
                id="retake-max-credits"
                type="number"
                min={1}
                max={9}
                step={1}
                value={maxCredits}
                onChange={(e) => setMaxCredits(e.target.value)}
                className="h-9 w-20"
              />
            </div>
            <div className="min-w-48 flex-1 space-y-1">
              <label htmlFor="retake-exclude" className="text-muted-foreground">
                Loại môn theo tên (vd: tiếng Nhật)
              </label>
              <Input
                id="retake-exclude"
                value={excludedTerm}
                onChange={(e) => setExcludedTerm(e.target.value)}
                placeholder="Để trống = không loại"
                className="h-9"
              />
            </div>
            <div className="space-y-1">
              <span className="block text-muted-foreground">Điểm giả định</span>
              <div className="flex flex-wrap gap-1.5">
                {ASSUMED_OPTIONS.map((opt) => (
                  <Button
                    key={opt.letter}
                    type="button"
                    size="sm"
                    variant={assumedLetter === opt.letter ? "default" : "secondary"}
                    onClick={() => setAssumedLetter(opt.letter)}
                  >
                    {opt.label}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert variant={advice.reachesTarget ? "success" : "default"}>
            {advice.reachesTarget ? (
              <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
            ) : (
              <TrendingUp className="size-4 shrink-0 mt-0.5 text-primary" />
            )}
            <div className="text-xs space-y-1">
              <p className="font-semibold">{advice.summaryMessage}</p>
              <p className="text-muted-foreground">
                {advice.includedProjectedCount > 0 && (
                  <>
                    Đã gộp{" "}
                    <strong className="text-foreground">
                      {advice.includedProjectedCount} môn kỳ này
                    </strong>{" "}
                    (nền GPA {advice.baselineGpa4.toFixed(2)}) ·{" "}
                  </>
                )}
                Quỹ học lại/cải thiện an toàn còn lại:{" "}
                <strong className="text-foreground">
                  {advice.remainingSafeBudget} TC
                </strong>{" "}
                · GPA dự kiến sau tổ hợp gợi ý:{" "}
                <strong className="text-primary">
                  {advice.projectedGpa4.toFixed(2)}
                </strong>
              </p>
            </div>
          </Alert>

          {advice.remainingCredits > 0 &&
            advice.recommended.length > 0 &&
            advice.requiredRemainingBefore &&
            advice.requiredRemainingAfter && (
              <div className="rounded-xl border border-border bg-muted/40 p-3.5 text-xs space-y-2">
                <p className="font-semibold text-foreground">
                  Tác động lên {advice.remainingCredits} tín chỉ còn lại của CTĐT:
                </p>
                <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span>Trước cải thiện:</span>
                    <Badge variant="outline">
                      TB ~{advice.requiredRemainingBefore.requiredGpa4.toFixed(2)}/4.0
                    </Badge>
                    {advice.requiredRemainingBefore.breakdown.map((b) => (
                      <Badge key={`before-${b.letter}`} variant="secondary">
                        {b.credits} TC {b.letter}
                      </Badge>
                    ))}
                  </div>
                  <ArrowRight className="size-3.5 text-primary shrink-0" />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span>Sau cải thiện:</span>
                    <Badge variant="success">
                      TB ~{advice.requiredRemainingAfter.requiredGpa4.toFixed(2)}/4.0
                    </Badge>
                    {advice.requiredRemainingAfter.breakdown.map((b) => (
                      <Badge key={`after-${b.letter}`} variant="default">
                        {b.credits} TC {b.letter} (≥{b.min10.toFixed(1)})
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            )}

          {advice.recommended.length > 0 && (
            <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                <Award className="size-4" />
                Tổ hợp tối ưu đề xuất ({advice.recommended.length} môn ·{" "}
                {advice.recommendedCredits} TC):
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {advice.recommended.map((item) => (
                  <div
                    key={item.subject.id}
                    className="rounded-xl border border-border bg-card p-3 space-y-1 text-xs"
                  >
                    <div className="font-semibold text-foreground line-clamp-1">
                      {item.subject.name}
                    </div>
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span>
                        {item.subject.credits} TC ·{" "}
                        <strong className="text-rose-600 dark:text-rose-400">
                          {item.subject.letter}
                        </strong>{" "}
                        →{" "}
                        <strong className="text-emerald-600 dark:text-emerald-400">
                          {assumedLetter}
                        </strong>
                      </span>
                      <Badge variant="success">
                        +{item.gpaGain.toFixed(3)} GPA
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {advice.allCandidates.length > 0 ? (
            <div className="rounded-xl border border-border overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border bg-muted/60 text-muted-foreground font-semibold">
                    <th className="p-3">Học phần có thể cải thiện</th>
                    <th className="p-3 text-center">TC</th>
                    <th className="p-3 text-center">Điểm hiện tại</th>
                    <th className="p-3 text-center">Mức tăng GPA</th>
                    <th className="p-3 text-center">Hiệu quả / TC</th>
                    <th className="p-3 text-right">Đề xuất</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {advice.allCandidates.slice(0, 15).map((cand) => {
                    const isPicked = recommendedIds.has(cand.subject.id);
                    return (
                      <tr
                        key={cand.subject.id}
                        className={
                          isPicked
                            ? "bg-primary/5"
                            : "hover:bg-muted/40 transition-colors"
                        }
                      >
                        <td className="p-3 font-medium text-foreground">
                          {cand.subject.name}
                        </td>
                        <td className="p-3 text-center tabular-nums">
                          {cand.subject.credits}
                        </td>
                        <td className="p-3 text-center">
                          <Badge
                            variant={
                              cand.subject.letter === "F"
                                ? "destructive"
                                : cand.currentScore4 <= 2.0
                                  ? "warning"
                                  : "secondary"
                            }
                          >
                            {cand.subject.letter} ({cand.currentScore4.toFixed(1)})
                          </Badge>
                        </td>
                        <td className="p-3 text-center font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          +{cand.gpaGain.toFixed(3)}
                        </td>
                        <td className="p-3 text-center text-muted-foreground tabular-nums">
                          +{cand.gainPerCredit.toFixed(3)}/TC
                        </td>
                        <td className="p-3 text-right">
                          {isPicked ? (
                            <Badge variant="success">Nên ưu tiên</Badge>
                          ) : cand.subject.letter === "F" ? (
                            <Badge variant="destructive">Bắt buộc học lại</Badge>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground text-center py-6">
              Chưa có môn nào có điểm thấp hơn mức {assumedLetter}.
            </p>
          )}
        </CardContent>
      </Card>

      <GraduationScenarioPanel
        subjects={subjects}
        programTotalCredits={programTotalCredits}
        hasDisciplineWarning={hasDisciplineWarning}
        assumedRetakeLetter={assumedLetter}
        maxRetakeCredits={Number(maxCredits) || 9}
        excludeNameContains={excludedTerm}
      />
    </div>
  );
}
