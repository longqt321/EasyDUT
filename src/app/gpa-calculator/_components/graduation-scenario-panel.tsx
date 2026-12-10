"use client";

import { useMemo, useState } from "react";
import {
  Award,
  ChevronDown,
  ChevronRight,
  ShieldAlert,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { computeGraduationScenarios } from "@/lib/tools/gpa-calculator/engine";
import type {
  GpaSubject,
  LetterGrade,
  ScenarioResult,
} from "@/lib/tools/gpa-calculator/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

interface GraduationScenarioPanelProps {
  subjects: GpaSubject[];
  programTotalCredits: number;
  hasDisciplineWarning?: boolean;
  assumedRetakeLetter: LetterGrade;
  maxRetakeCredits?: number;
  excludeNameContains?: string;
}

function ScenarioCell({
  result,
  label,
  tone,
}: {
  result: ScenarioResult;
  label: string;
  tone: "best" | "safe";
}) {
  const [open, setOpen] = useState(false);
  const toneClass =
    tone === "best"
      ? "border-emerald-500/30 bg-emerald-500/5"
      : "border-amber-500/30 bg-amber-500/5";

  return (
    <div className={`rounded-xl border p-3.5 space-y-2 ${toneClass}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          <p className="text-2xl font-bold tabular-nums leading-tight">
            {result.gpa4.toFixed(2)}
            <span className="text-xs font-normal text-muted-foreground">/4.0</span>
          </p>
        </div>
        <Badge variant={result.reachesTarget ? "success" : "secondary"}>
          {result.effectiveDegree}
        </Badge>
      </div>

      <div className="flex flex-wrap gap-1.5 text-[11px]">
        <Badge variant={result.reachesTarget ? "success" : "outline"}>
          {result.reachesTarget ? "Đạt mốc" : "Chưa đạt mốc"}
        </Badge>
        {result.downgraded && (
          <Badge variant="destructive">Hạ từ {result.classification}</Badge>
        )}
        {result.requiredFutureGpa4 !== null && (
          <Badge variant="secondary">
            Kỳ tới TB ≥ {result.requiredFutureGpa4.toFixed(2)}/4.0
          </Badge>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {result.futureBreakdown.map((b) => (
          <Badge key={`${b.letter}-${b.credits}`} variant="outline">
            {b.credits} TC {b.letter} (≥{b.min10.toFixed(1)})
          </Badge>
        ))}
        {result.futureBreakdown.length === 0 && (
          <span className="text-[11px] text-muted-foreground">
            Không còn tín chỉ nào cần học.
          </span>
        )}
      </div>

      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-7 px-2 text-[11px]"
        onClick={() => setOpen((prev) => !prev)}
      >
        {open ? (
          <ChevronDown className="size-3.5" />
        ) : (
          <ChevronRight className="size-3.5" />
        )}
        Chi tiết phân bổ
      </Button>

      {open && (
        <div className="rounded-lg border border-border bg-card p-2.5 text-[11px] space-y-1">
          <p>
            Học lại/cải thiện: <strong>{result.retakeCredits} TC</strong>
            {result.excessRetakeCredits > 0 && (
              <span className="text-rose-600 dark:text-rose-400">
                {" "}
                (vượt {result.excessRetakeCredits} TC)
              </span>
            )}
          </p>
          <p>
            Xếp loại thô: <strong>{result.classification}</strong> · Bằng thực tế:{" "}
            <strong>{result.effectiveDegree}</strong>
          </p>
          {result.futureBreakdown.length > 0 && (
            <p className="text-muted-foreground">
              {result.futureBreakdown
                .map(
                  (b) =>
                    `${b.credits} TC đạt ${b.letter} (≥ ${b.min10.toFixed(1)}/10)`,
                )
                .join(" + ")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function GraduationScenarioPanel({
  subjects,
  programTotalCredits,
  hasDisciplineWarning,
  assumedRetakeLetter,
  maxRetakeCredits = 9,
  excludeNameContains = "",
}: GraduationScenarioPanelProps) {
  const scenarios = useMemo(
    () =>
      computeGraduationScenarios(subjects, programTotalCredits, {
        hasDisciplineWarning,
        assumedRetakeLetter,
        maxRetakeCredits,
        excludeNameContains,
      }),
    [subjects, programTotalCredits, hasDisciplineWarning, assumedRetakeLetter, maxRetakeCredits, excludeNameContains],
  );

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Target className="size-4 text-primary" />
          Kịch bản tốt nhất & sàn an toàn theo mốc bằng
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Kết hợp điểm dự kiến kỳ này, học cải thiện tối đa {maxRetakeCredits} TC trong quỹ 5% và{" "}
          <strong>{scenarios.futureCredits} TC còn lại</strong> (đã trừ kỳ này). Quy
          đổi thang 10 của DUT, không dùng mốc 3.85/4.0.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2 text-[11px] text-muted-foreground">
          <Badge variant="secondary">
            Kỳ này: {scenarios.projectedCredits} TC dự kiến
          </Badge>
          <Badge variant="secondary">
            Còn lại: {scenarios.futureCredits} TC
          </Badge>
          <Badge variant="secondary">
            Quỹ 5%: {scenarios.usedRetakeCredits}/{scenarios.maxRetakeCredits} TC
          </Badge>
          <Badge variant="outline">
            Mức học lại giả định: {scenarios.assumedRetakeLetter}
          </Badge>
        </div>

        {scenarios.warning && (
          <Alert variant="warning">
            <ShieldAlert className="size-4 shrink-0 mt-0.5" />
            <span className="text-xs">{scenarios.warning}</span>
          </Alert>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted/60 text-muted-foreground font-semibold">
                <th className="p-3">Mốc bằng</th>
                <th className="p-3">
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="size-3.5 text-emerald-600" />
                    Tốt nhất (kỳ này tối ưu + tương lai toàn A)
                  </span>
                </th>
                <th className="p-3">
                  <span className="inline-flex items-center gap-1">
                    <TrendingUp className="size-3.5 text-amber-600" />
                    Sàn an toàn (kỳ này giữ nguyên + tối thiểu đạt mốc)
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {scenarios.rows.map((row) => (
                <tr key={row.targetLabel}>
                  <td className="p-3 align-top">
                    <div className="flex items-center gap-1.5 font-semibold text-foreground">
                      <Award className="size-3.5 text-primary" />
                      {row.targetLabel}
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      GPA ≥ {row.targetGpa4.toFixed(1)}/4.0
                    </p>
                  </td>
                  <td className="p-3 align-top min-w-[220px]">
                    <ScenarioCell result={row.best} label="Tốt nhất" tone="best" />
                  </td>
                  <td className="p-3 align-top min-w-[220px]">
                    <ScenarioCell result={row.safe} label="Sàn an toàn" tone="safe" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
