"use client";

import { Target, CheckCircle2, AlertTriangle, TrendingUp } from "lucide-react";
import { predictTargetGpa } from "@/lib/tools/gpa-calculator/engine";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

interface TargetPredictorCardProps {
  currentGpa4: number;
  currentCredits: number;
  targetGpa: number;
  remainingCredits: number;
  onChangeTarget: (value: number) => void;
  onChangeRemaining: (value: number) => void;
}

const PRESETS = [
  { label: "Khá (2.50)", value: 2.5 },
  { label: "Giỏi (3.20)", value: 3.2 },
  { label: "Xuất sắc (3.60)", value: 3.6 },
] as const;

export function TargetPredictorCard({
  currentGpa4,
  currentCredits,
  targetGpa,
  remainingCredits,
  onChangeTarget,
  onChangeRemaining,
}: TargetPredictorCardProps) {
  const prediction = predictTargetGpa(
    currentGpa4,
    currentCredits,
    targetGpa,
    remainingCredits,
  );

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Target className="size-4 text-primary" />
          Dự báo GPA mục tiêu
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((preset) => (
            <Button
              key={preset.value}
              type="button"
              size="sm"
              variant={targetGpa === preset.value ? "default" : "secondary"}
              onClick={() => onChangeTarget(preset.value)}
            >
              {preset.label}
            </Button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="target-gpa-input"
              className="text-xs font-medium text-muted-foreground"
            >
              GPA mục tiêu (thang 4)
            </label>
            <Input
              id="target-gpa-input"
              type="number"
              step="0.05"
              min="0.1"
              max="4.0"
              value={targetGpa || ""}
              onChange={(e) => onChangeTarget(parseFloat(e.target.value) || 0)}
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="remaining-credits-input"
              className="text-xs font-medium text-muted-foreground"
            >
              Số tín chỉ còn lại
            </label>
            <Input
              id="remaining-credits-input"
              type="number"
              step="1"
              min="1"
              max="200"
              value={remainingCredits || ""}
              onChange={(e) =>
                onChangeRemaining(parseInt(e.target.value, 10) || 0)
              }
            />
          </div>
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
          <span className="text-xs leading-relaxed">{prediction.message}</span>
        </Alert>
      </CardContent>
    </Card>
  );
}
