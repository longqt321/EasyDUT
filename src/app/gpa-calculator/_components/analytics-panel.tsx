import { useMemo } from "react";
import { AlertTriangle, BarChart3, CheckCircle2, ShieldCheck } from "lucide-react";
import {
  computeGradeDistribution,
  computeSemesterStats,
} from "@/lib/tools/gpa-calculator/engine";
import type {
  GpaSubject,
  GpaSummary,
} from "@/lib/tools/gpa-calculator/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface AnalyticsPanelProps {
  subjects: GpaSubject[];
  summary: GpaSummary;
  programTotalCredits: number;
}

export function AnalyticsPanel({
  subjects,
  summary,
  programTotalCredits,
}: AnalyticsPanelProps) {
  const semesters = useMemo(() => computeSemesterStats(subjects), [subjects]);
  const distribution = useMemo(
    () => computeGradeDistribution(subjects),
    [subjects],
  );
  const maxGradeCount = Math.max(1, ...distribution.map((d) => d.count));

  return (
    <div className="space-y-4">
      {/* Academic Warning Radar */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Tiến độ hoàn thành CTĐT</span>
              <span className="font-bold text-primary">
                {summary.progressPercent}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${summary.progressPercent}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Đạt {summary.passedCredits} / {programTotalCredits} TC (còn{" "}
              {summary.remainingCredits} TC)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Tín chỉ nợ (Điểm F)</span>
              {summary.failedCredits > 0 ? (
                <AlertTriangle className="size-4 text-rose-500" />
              ) : (
                <CheckCircle2 className="size-4 text-emerald-500" />
              )}
            </div>
            <p className="text-2xl font-bold tabular-nums text-foreground">
              {summary.failedCredits} TC
            </p>
            <p className="text-[11px] text-muted-foreground">
              {summary.failedCredits > 0
                ? "Cần học lại các môn F để đủ điều kiện xét tốt nghiệp."
                : "Không có môn nợ — rất tốt!"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Hạng bằng dự kiến</span>
              <ShieldCheck
                className={`size-4 ${
                  summary.isDowngraded ? "text-rose-500" : "text-emerald-500"
                }`}
              />
            </div>
            <div className="flex items-center gap-2">
              <p className="text-2xl font-bold text-foreground">
                {summary.effectiveDegree}
              </p>
              {summary.isDowngraded && (
                <Badge variant="destructive">Bị hạ 1 bậc</Badge>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Quỹ học lại 5%: {summary.retakeCredits}/{summary.maxRetakeCredits}{" "}
              TC
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* GPA by Semester */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <BarChart3 className="size-4 text-primary" />
              Xu hướng GPA theo từng học kỳ
            </CardTitle>
          </CardHeader>
          <CardContent>
            {semesters.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">
                Dán bảng điểm từ sv.dut.udn.vn (có cột Kỳ/Năm học) để xem xu
                hướng GPA từng kỳ.
              </p>
            ) : (
              <div className="space-y-2.5">
                {semesters.map((sem) => {
                  const pct = Math.min(100, Math.round((sem.gpa4 / 4) * 100));
                  return (
                    <div key={sem.semester} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-medium text-foreground flex items-center gap-1.5">
                          Kỳ {sem.semester}
                          {sem.hasProjected && (
                            <Badge variant="default" className="text-[10px] px-1.5 py-0">
                              Dự kiến
                            </Badge>
                          )}
                        </span>
                        <span className="text-muted-foreground tabular-nums">
                          <strong className="text-foreground">
                            {sem.gpa4.toFixed(2)}
                          </strong>{" "}
                          ({sem.credits} TC · {sem.subjectCount} môn)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Grade Distribution */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <BarChart3 className="size-4 text-primary" />
              Phân bố điểm chữ (A+ → F)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {distribution.map((row) => {
              const barPct = Math.round((row.count / maxGradeCount) * 100);
              return (
                <div
                  key={row.letter}
                  className="grid grid-cols-12 items-center gap-2 text-xs"
                >
                  <span className="col-span-2 font-bold text-foreground">
                    {row.letter}
                  </span>
                  <div className="col-span-7 h-2.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        row.letter === "F"
                          ? "bg-rose-500"
                          : row.letter === "D" || row.letter === "D+"
                            ? "bg-amber-500"
                            : row.letter === "A+" || row.letter === "A"
                              ? "bg-emerald-500"
                              : "bg-primary"
                      }`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                  <span className="col-span-3 text-right text-muted-foreground tabular-nums">
                    {row.count} môn ({row.percent}%)
                  </span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
