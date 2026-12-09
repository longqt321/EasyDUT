"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Calendar, Plus, Sliders, Trash2 } from "lucide-react";
import {
  LETTER_GRADES,
  letterToScore4,
  simulateWithInProgress,
} from "@/lib/tools/gpa-calculator/engine";
import type {
  GpaSubject,
  GpaSummary,
  InProgressSubject,
  LetterGrade,
} from "@/lib/tools/gpa-calculator/types";
import { STORAGE_KEYS, readStorage } from "@/lib/shared/storage";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface WhatIfSimulatorPanelProps {
  subjects: GpaSubject[];
  currentSummary: GpaSummary;
  inProgress: InProgressSubject[];
  programTotalCredits: number;
  hasDisciplineWarning: boolean;
  onChangeInProgress: (next: InProgressSubject[]) => void;
}

interface StoredScheduleLite {
  courses?: { code?: string; name: string; credits: number }[];
}

export function WhatIfSimulatorPanel({
  subjects,
  currentSummary,
  inProgress,
  programTotalCredits,
  hasDisciplineWarning,
  onChangeInProgress,
}: WhatIfSimulatorPanelProps) {
  const [name, setName] = useState("");
  const [credits, setCredits] = useState("3");
  const [projectedLetter, setProjectedLetter] = useState<LetterGrade>("A");
  const [importMsg, setImportMsg] = useState<string | null>(null);

  const simulated = useMemo(
    () =>
      simulateWithInProgress(
        subjects,
        inProgress,
        programTotalCredits,
        hasDisciplineWarning,
      ),
    [subjects, inProgress, programTotalCredits, hasDisciplineWarning],
  );

  const deltaGpa = Math.round((simulated.gpa4 - currentSummary.gpa4) * 100) / 100;

  const handleImportFromSchedule = () => {
    const saved = readStorage<StoredScheduleLite | null>(
      STORAGE_KEYS.schedule,
      null,
    );
    const courses = Array.isArray(saved?.courses) ? saved.courses : [];
    if (courses.length === 0) {
      setImportMsg(
        "Chưa tìm thấy môn nào trong Thời Khóa Biểu. Hãy parse TKB trước ở trang Thời Khóa Biểu.",
      );
      return;
    }

    const existingNames = new Set(
      inProgress.map((s) => s.name.trim().toLowerCase()),
    );
    const added: InProgressSubject[] = [];
    for (const c of courses) {
      if (!c.name || !c.credits || c.credits <= 0) continue;
      if (existingNames.has(c.name.trim().toLowerCase())) continue;
      added.push({
        id: `tkb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        code: c.code,
        name: c.name,
        credits: c.credits,
        projectedLetter: "B+",
      });
    }

    if (added.length === 0) {
      setImportMsg("Các môn từ Thời Khóa Biểu đã có sẵn trong danh sách giả lập.");
      return;
    }

    onChangeInProgress([...added, ...inProgress]);
    setImportMsg(`Đã thêm ${added.length} môn từ Thời Khóa Biểu hiện tại.`);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    const cr = parseFloat(credits);
    if (!trimmed || !Number.isFinite(cr) || cr <= 0) return;

    onChangeInProgress([
      {
        id: `sim-${Date.now()}`,
        name: trimmed,
        credits: cr,
        projectedLetter,
      },
      ...inProgress,
    ]);
    setName("");
  };

  return (
    <div className="space-y-4">
      {/* Live Before -> After Comparison */}
      <Card className="border-primary/25 bg-linear-to-r from-primary/5 via-card to-emerald-500/5">
        <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase text-muted-foreground">
                GPA hiện tại
              </p>
              <p className="text-2xl font-bold tabular-nums">
                {currentSummary.gpa4.toFixed(2)}
              </p>
              <Badge variant="secondary" className="mt-1">
                {currentSummary.effectiveDegree}
              </Badge>
            </div>
            <ArrowRight className="size-5 text-muted-foreground" />
            <div>
              <p className="text-[11px] font-semibold uppercase text-primary">
                GPA dự kiến sau kỳ này
              </p>
              <div className="flex items-baseline gap-2">
                <p className="text-3xl font-bold tabular-nums text-primary">
                  {simulated.gpa4.toFixed(2)}
                </p>
                <span
                  className={`text-xs font-bold tabular-nums ${
                    deltaGpa > 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : deltaGpa < 0
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-muted-foreground"
                  }`}
                >
                  {deltaGpa >= 0 ? `+${deltaGpa.toFixed(2)}` : deltaGpa.toFixed(2)}
                </span>
              </div>
              <Badge variant="default" className="mt-1">
                {simulated.effectiveDegree}
              </Badge>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleImportFromSchedule}
            >
              <Calendar className="size-3.5" />
              Lấy môn từ TKB hiện tại
            </Button>
          </div>
        </CardContent>
      </Card>

      {importMsg && (
        <p className="text-xs text-muted-foreground px-1">{importMsg}</p>
      )}

      {/* Add & Edit In-Progress Courses */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Sliders className="size-4 text-primary" />
            Môn đang học kỳ này ({inProgress.length} môn)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={handleAdd}
            className="grid gap-2.5 sm:grid-cols-12 items-end"
          >
            <div className="sm:col-span-6">
              <Input
                placeholder="Tên môn đang học (VD: Khai phá dữ liệu Web)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <Input
                type="number"
                step="0.5"
                min="0.5"
                max="15"
                value={credits}
                onChange={(e) => setCredits(e.target.value)}
                aria-label="Số tín chỉ môn giả lập"
                required
              />
            </div>
            <div className="sm:col-span-3">
              <Select
                value={projectedLetter}
                onValueChange={(v) => setProjectedLetter(v as LetterGrade)}
              >
                <SelectTrigger className="w-full h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LETTER_GRADES.map((g) => (
                    <SelectItem key={g} value={g}>
                      Dự kiến {g} ({letterToScore4(g).toFixed(1)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-1">
              <Button type="submit" className="w-full h-10" title="Thêm môn">
                <Plus className="size-4" />
              </Button>
            </div>
          </form>

          {inProgress.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-6">
              Chưa có môn đang học. Dán bảng điểm sv.dut.udn.vn (tự giữ lại các
              môn kỳ hiện tại chưa có điểm) hoặc bấm &quot;Lấy môn từ TKB hiện
              tại&quot;.
            </p>
          ) : (
            <div className="space-y-2">
              {inProgress.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground truncate">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {item.credits} TC
                      {item.semester ? ` · Kỳ ${item.semester}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      value={item.projectedLetter}
                      onValueChange={(v) =>
                        onChangeInProgress(
                          inProgress.map((s) =>
                            s.id === item.id
                              ? { ...s, projectedLetter: v as LetterGrade }
                              : s,
                          ),
                        )
                      }
                    >
                      <SelectTrigger className="h-8 w-28 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {LETTER_GRADES.map((g) => (
                          <SelectItem key={g} value={g}>
                            {g} ({letterToScore4(g).toFixed(1)})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground hover:text-rose-600"
                      onClick={() =>
                        onChangeInProgress(
                          inProgress.filter((s) => s.id !== item.id),
                        )
                      }
                      aria-label={`Xóa ${item.name}`}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
