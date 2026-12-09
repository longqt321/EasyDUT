"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Target,
  TrendingUp,
} from "lucide-react";
import {
  DUT_PROGRAM_PRESETS,
  predictTargetGpa,
} from "@/lib/tools/gpa-calculator/engine";
import type { GpaSummary } from "@/lib/tools/gpa-calculator/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

interface TargetPredictorCardProps {
  summary: GpaSummary;
  programTotalCredits: number;
  hasDisciplineWarning: boolean;
  targetGpa: number;
  onChangeProgramCredits: (value: number) => void;
  onChangeDiscipline: (value: boolean) => void;
  onChangeTarget: (value: number) => void;
}

const TARGET_PRESETS = [
  { label: "Khá (2.50)", value: 2.5 },
  { label: "Giỏi (3.20)", value: 3.2 },
  { label: "Xuất sắc (3.60)", value: 3.6 },
] as const;

export function TargetPredictorCard({
  summary,
  programTotalCredits,
  hasDisciplineWarning,
  targetGpa,
  onChangeProgramCredits,
  onChangeDiscipline,
  onChangeTarget,
}: TargetPredictorCardProps) {
  // Draft state để người dùng gõ/xóa số nhiều chữ số không bị giật về giá trị mặc định giữa chừng
  const [programDraft, setProgramDraft] = useState<string | null>(null);
  const [targetDraft, setTargetDraft] = useState<string | null>(null);

  const prediction = predictTargetGpa(
    summary.gpa4,
    summary.countedCredits,
    targetGpa,
    summary.remainingCredits,
    {
      failedCredits: summary.failedCredits,
      isDowngraded: summary.isDowngraded,
    },
  );

  const retakeRatio =
    summary.maxRetakeCredits > 0
      ? Math.min(
          100,
          Math.round((summary.retakeCredits / summary.maxRetakeCredits) * 100),
        )
      : 0;
  const isOverBudget = summary.retakeCredits > summary.maxRetakeCredits;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Target className="size-4 text-primary" />
          Chương trình đào tạo, Quỹ 5% &amp; Dự báo mục tiêu
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Preset tổng TC CTĐT */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-muted-foreground">
            Tổng số tín chỉ toàn chương trình (tự tính TC còn lại &amp; quỹ
            5%):
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {DUT_PROGRAM_PRESETS.map((p) => (
              <Button
                key={p.credits}
                type="button"
                size="sm"
                variant={
                  programTotalCredits === p.credits ? "default" : "secondary"
                }
                onClick={() => {
                  setProgramDraft(null);
                  onChangeProgramCredits(p.credits);
                }}
              >
                {p.label}
              </Button>
            ))}
            <Input
              type="number"
              min="30"
              max="250"
              value={programDraft ?? String(programTotalCredits)}
              onChange={(e) => {
                const raw = e.target.value;
                setProgramDraft(raw);
                const parsed = parseInt(raw, 10);
                if (Number.isFinite(parsed) && parsed >= 30 && parsed <= 250) {
                  onChangeProgramCredits(parsed);
                }
              }}
              onBlur={() => {
                if (programDraft !== null) {
                  const parsed = parseInt(programDraft, 10);
                  if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 300) {
                    onChangeProgramCredits(parsed);
                  }
                  setProgramDraft(null);
                }
              }}
              aria-label="Tổng số tín chỉ chương trình đào tạo"
              className="h-8 w-20 text-xs text-center"
            />
          </div>
        </div>

        {/* Thanh quỹ học lại/cải thiện 5% */}
        <div className="rounded-xl border border-border bg-muted/40 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-foreground">
              Quỹ học lại / cải thiện an toàn (≤ 5% CTĐT)
            </span>
            <span
              className={`font-mono font-bold tabular-nums ${
                isOverBudget
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {summary.retakeCredits} / {summary.maxRetakeCredits} TC
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full rounded-full transition-all ${
                isOverBudget
                  ? "bg-rose-500"
                  : retakeRatio >= 80
                    ? "bg-amber-500"
                    : "bg-emerald-500"
              }`}
              style={{ width: `${retakeRatio}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>
              Còn lại:{" "}
              <strong className="text-foreground">
                {summary.remainingCredits} TC
              </strong>{" "}
              để tốt nghiệp ({summary.progressPercent}%)
            </span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={hasDisciplineWarning}
                onChange={(e) => onChangeDiscipline(e.target.checked)}
                className="size-3.5 accent-primary"
              />
              <span>Có kỷ luật ≥ Cảnh cáo</span>
            </label>
          </div>
        </div>

        {/* Cảnh báo hạ bậc bằng */}
        {summary.isDowngraded && (
          <Alert variant="destructive">
            <ShieldAlert className="size-4 shrink-0 mt-0.5" />
            <div className="text-xs space-y-0.5">
              <p className="font-semibold">
                Cảnh báo hạ bậc bằng: {summary.classification} →{" "}
                {summary.effectiveDegree}
              </p>
              {summary.downgradeReasons.map((r, idx) => (
                <p key={idx}>{r}</p>
              ))}
            </div>
          </Alert>
        )}

        {/* Mục tiêu GPA */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {TARGET_PRESETS.map((preset) => (
              <Button
                key={preset.value}
                type="button"
                size="sm"
                variant={targetGpa === preset.value ? "default" : "secondary"}
                onClick={() => {
                  setTargetDraft(null);
                  onChangeTarget(preset.value);
                }}
              >
                {preset.label}
              </Button>
            ))}
          </div>
          <Input
            id="target-gpa-input"
            type="number"
            step="0.05"
            min="0.1"
            max="4.0"
            value={targetDraft ?? String(targetGpa)}
            onChange={(e) => {
              const raw = e.target.value;
              setTargetDraft(raw);
              const parsed = parseFloat(raw.replace(",", "."));
              if (Number.isFinite(parsed) && parsed > 0 && parsed <= 4.0) {
                onChangeTarget(parsed);
              }
            }}
            onBlur={() => {
              if (targetDraft !== null) {
                const parsed = parseFloat(targetDraft.replace(",", "."));
                if (Number.isFinite(parsed) && parsed > 0 && parsed <= 4.0) {
                  onChangeTarget(Math.round(parsed * 100) / 100);
                }
                setTargetDraft(null);
              }
            }}
            aria-label="GPA mục tiêu thang 4"
            className="h-8 w-20 text-xs text-center"
          />
        </div>

        <Alert
          variant={
            prediction.status === "achieved"
              ? "success"
              : prediction.status === "impossible"
                ? "destructive"
                : prediction.status === "possible"
                  ? "default"
                  : "warning"
          }
        >
          {prediction.status === "achieved" ? (
            <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
          ) : prediction.status === "impossible" ? (
            <AlertTriangle className="size-4 shrink-0 mt-0.5" />
          ) : (
            <TrendingUp className="size-4 shrink-0 mt-0.5 text-primary" />
          )}
          <div className="space-y-2 text-xs leading-relaxed">
            <p>{prediction.message}</p>
            {prediction.status === "possible" &&
              prediction.breakdown.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {prediction.breakdown.map((b) => (
                    <Badge key={b.letter} variant="secondary">
                      {b.credits} TC · {b.letter} (≥ {b.min10.toFixed(1)}/10)
                    </Badge>
                  ))}
                </div>
              )}
          </div>
        </Alert>
      </CardContent>
    </Card>
  );
}
