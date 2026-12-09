"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  GraduationCap,
  Info,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  LETTER_GRADES,
  calculateGpaSummary,
  isNonGpaCourse,
  letterToScore4,
  score10ToLetter,
} from "@/lib/tools/gpa-calculator/engine";
import {
  GPA_SAMPLE_DATA,
  parseGradesText,
} from "@/lib/tools/gpa-calculator/parser";
import type {
  GpaSubject,
  LetterGrade,
} from "@/lib/tools/gpa-calculator/types";
import {
  STORAGE_CHANGE_EVENT,
  STORAGE_KEYS,
  readStorage,
  removeStorage,
  writeStorage,
} from "@/lib/shared/storage";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GradeScaleDialog } from "./_components/grade-scale-dialog";
import { PasteGradesDialog } from "./_components/paste-grades-dialog";
import { TargetPredictorCard } from "./_components/target-predictor-card";

interface StoredGpa {
  subjects: GpaSubject[];
  targetGpa: number;
  remainingCredits: number;
  updatedAt: string;
}

export default function GpaCalculatorPage() {
  const [subjects, setSubjects] = useState<GpaSubject[]>([]);
  const [targetGpa, setTargetGpa] = useState(3.2);
  const [remainingCredits, setRemainingCredits] = useState(30);
  const [hydrated, setHydrated] = useState(false);

  // Form thêm môn nhanh
  const [newName, setNewName] = useState("");
  const [newCredits, setNewCredits] = useState("3");
  const [newScore10, setNewScore10] = useState("");
  const [newLetter, setNewLetter] = useState<LetterGrade>("A");

  // Tìm kiếm & thông báo import
  const [query, setQuery] = useState("");
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);

  useEffect(() => {
    const hydrate = () => {
      const saved = readStorage<StoredGpa | null>(STORAGE_KEYS.gpa, null);
      if (saved && Array.isArray(saved.subjects)) {
        setSubjects(saved.subjects);
        if (typeof saved.targetGpa === "number") setTargetGpa(saved.targetGpa);
        if (typeof saved.remainingCredits === "number") {
          setRemainingCredits(saved.remainingCredits);
        }
      }
      setHydrated(true);
    };
    hydrate();
    window.addEventListener(STORAGE_CHANGE_EVENT, hydrate);
    return () => window.removeEventListener(STORAGE_CHANGE_EVENT, hydrate);
  }, []);

  const persist = (
    nextSubjects: GpaSubject[],
    nextTarget = targetGpa,
    nextRemaining = remainingCredits,
  ) => {
    if (!hydrated) return;
    writeStorage<StoredGpa>(STORAGE_KEYS.gpa, {
      subjects: nextSubjects,
      targetGpa: nextTarget,
      remainingCredits: nextRemaining,
      updatedAt: new Date().toISOString(),
    });
  };

  const summary = useMemo(() => calculateGpaSummary(subjects), [subjects]);

  const filteredSubjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return subjects;
    return subjects.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.code?.toLowerCase().includes(q) ?? false),
    );
  }, [subjects, query]);

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newName.trim();
    const credits = parseFloat(newCredits);
    if (!trimmedName || !Number.isFinite(credits) || credits <= 0) return;

    const parsed10 =
      newScore10.trim() !== "" ? parseFloat(newScore10.replace(",", ".")) : null;
    const valid10 =
      parsed10 !== null && Number.isFinite(parsed10) && parsed10 >= 0 && parsed10 <= 10
        ? Math.round(parsed10 * 10) / 10
        : null;
    const letter = valid10 !== null ? score10ToLetter(valid10) : newLetter;

    const item: GpaSubject = {
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmedName,
      credits,
      score10: valid10,
      letter,
      included: !isNonGpaCourse(trimmedName),
    };

    const next = [item, ...subjects];
    setSubjects(next);
    persist(next);
    setNewName("");
    setNewScore10("");
  };

  const handleUpdateSubject = (id: string, patch: Partial<GpaSubject>) => {
    const next = subjects.map((s) => (s.id === id ? { ...s, ...patch } : s));
    setSubjects(next);
    persist(next);
  };

  const handleDeleteSubject = (id: string) => {
    const next = subjects.filter((s) => s.id !== id);
    setSubjects(next);
    persist(next);
  };

  const handleImport = (
    imported: GpaSubject[],
    mode: "replace" | "append",
    meta: { warnings: string[]; mergedRetakes: number; skippedUngraded: number },
  ) => {
    setImportWarnings(meta.warnings);
    if (imported.length === 0) {
      setImportNotice(null);
      return;
    }

    const next = mode === "replace" ? imported : [...imported, ...subjects];
    setSubjects(next);
    persist(next);
    const details: string[] = [];
    if (meta.mergedRetakes > 0) {
      details.push(`gộp ${meta.mergedRetakes} môn học cải thiện`);
    }
    if (meta.skippedUngraded > 0) {
      details.push(`bỏ qua ${meta.skippedUngraded} môn chưa có điểm / 0 TC`);
    }
    setImportNotice(
      `Đã nhập ${imported.length} học phần${
        details.length > 0 ? ` (${details.join(", ")})` : ""
      }.`,
    );
  };

  const handleLoadSample = () => {
    const result = parseGradesText(GPA_SAMPLE_DATA);
    handleImport(result.subjects, "replace", {
      warnings: result.warnings,
      mergedRetakes: result.mergedRetakes,
      skippedUngraded: result.skippedUngraded,
    });
  };

  const handleClearAll = () => {
    setSubjects([]);
    setImportNotice(null);
    setImportWarnings([]);
    removeStorage(STORAGE_KEYS.gpa);
  };

  const handleTargetChange = (val: number) => {
    setTargetGpa(val);
    persist(subjects, val, remainingCredits);
  };

  const handleRemainingChange = (val: number) => {
    setRemainingCredits(val);
    persist(subjects, targetGpa, val);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 md:py-8 space-y-6">
      {/* Header */}
      <Card>
        <CardContent className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2.5">
              <GraduationCap className="size-6 text-primary shrink-0" />
              Tính Điểm GPA &amp; Dự Báo Mục Tiêu (DUT)
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Quy đổi thang 10 ↔ 4 chuẩn ĐH Bách khoa Đà Nẵng, nhập tay hoặc dán
              bảng điểm từ sv.dut.udn.vn.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PasteGradesDialog onImport={handleImport} />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleLoadSample}
            >
              <Sparkles className="size-3.5" />
              Dữ liệu mẫu
            </Button>
            <GradeScaleDialog />
          </div>
        </CardContent>
      </Card>

      {/* Bento Summary + Predictor */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7 grid gap-4 sm:grid-cols-3">
          <Card className="border-primary/25 bg-linear-to-br from-primary/10 via-card to-card">
            <CardContent className="p-5 flex flex-col justify-between h-full">
              <span className="text-xs font-semibold uppercase text-primary">
                GPA Tích lũy (Hệ 4)
              </span>
              <div className="mt-3">
                <p className="text-4xl font-bold tracking-tight tabular-nums text-foreground">
                  {summary.gpa4.toFixed(2)}
                </p>
                <Badge variant="default" className="mt-2">
                  {summary.classification}
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 flex flex-col justify-between h-full">
              <span className="text-xs font-semibold uppercase text-muted-foreground">
                Điểm TB (Hệ 10)
              </span>
              <div className="mt-3">
                <p className="text-4xl font-bold tracking-tight tabular-nums text-foreground">
                  {summary.gpa10.toFixed(2)}
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  Tính trên {summary.countedCredits} tín chỉ
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 flex flex-col justify-between h-full">
              <span className="text-xs font-semibold uppercase text-muted-foreground">
                Tín chỉ tích lũy
              </span>
              <div className="mt-3">
                <p className="text-4xl font-bold tracking-tight tabular-nums text-foreground">
                  {summary.passedCredits}
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  Tổng {summary.totalCredits} TC ({subjects.length} môn)
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-5">
          <TargetPredictorCard
            currentGpa4={summary.gpa4}
            currentCredits={summary.countedCredits}
            targetGpa={targetGpa}
            remainingCredits={remainingCredits}
            onChangeTarget={handleTargetChange}
            onChangeRemaining={handleRemainingChange}
          />
        </div>
      </div>

      {/* Notices */}
      {importNotice && (
        <Alert variant="success">
          <Info className="size-4 shrink-0 mt-0.5" />
          <span className="text-xs">{importNotice}</span>
        </Alert>
      )}
      {importWarnings.length > 0 && (
        <Alert variant="warning">
          <AlertTriangle className="size-4 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs">
            <p className="font-semibold">
              Một số dòng không đọc được khi dán ({importWarnings.length}):
            </p>
            <ul className="list-disc pl-4 space-y-0.5">
              {importWarnings.slice(0, 5).map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
        </Alert>
      )}

      {/* Quick Manual Add Form */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">
            Thêm học phần thủ công
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleAddSubject}
            className="grid gap-3 sm:grid-cols-12 items-end"
          >
            <div className="sm:col-span-5 space-y-1">
              <label
                htmlFor="new-subject-name"
                className="text-xs text-muted-foreground"
              >
                Tên học phần
              </label>
              <Input
                id="new-subject-name"
                placeholder="VD: Lập trình hướng đối tượng"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label
                htmlFor="new-subject-credits"
                className="text-xs text-muted-foreground"
              >
                Số TC
              </label>
              <Input
                id="new-subject-credits"
                type="number"
                step="0.5"
                min="0.5"
                max="15"
                value={newCredits}
                onChange={(e) => setNewCredits(e.target.value)}
                required
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label
                htmlFor="new-subject-score10"
                className="text-xs text-muted-foreground"
              >
                Điểm hệ 10 (tùy chọn)
              </label>
              <Input
                id="new-subject-score10"
                type="number"
                step="0.1"
                min="0"
                max="10"
                placeholder="VD: 8.5"
                value={newScore10}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewScore10(val);
                  const n = parseFloat(val);
                  if (Number.isFinite(n) && n >= 0 && n <= 10) {
                    setNewLetter(score10ToLetter(n));
                  }
                }}
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <span className="block text-xs text-muted-foreground">
                Điểm chữ
              </span>
              <Select
                value={newLetter}
                onValueChange={(v) => {
                  setNewLetter(v as LetterGrade);
                  setNewScore10("");
                }}
              >
                <SelectTrigger className="w-full h-10">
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
            </div>

            <div className="sm:col-span-1">
              <Button type="submit" className="w-full h-10" title="Thêm môn">
                <Plus className="size-4" />
                <span className="sm:hidden">Thêm học phần</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Subject List Table */}
      <Card>
        <CardContent className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Tìm theo tên hoặc mã học phần..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>

            {subjects.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleClearAll}
                className="text-rose-600 hover:text-rose-700 dark:text-rose-400"
              >
                <Trash2 className="size-3.5" />
                Xóa toàn bộ bảng điểm
              </Button>
            )}
          </div>

          {filteredSubjects.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground space-y-2">
              <GraduationCap className="size-10 mx-auto opacity-40" />
              <p className="text-sm">
                {subjects.length === 0
                  ? 'Chưa có học phần nào. Thêm thủ công ở trên, bấm "Dán bảng điểm SV" hoặc "Dữ liệu mẫu".'
                  : "Không tìm thấy học phần phù hợp với từ khóa."}
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-border overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border bg-muted/60 text-muted-foreground font-semibold">
                    <th className="p-3 w-12 text-center" title="Tính vào GPA">
                      GPA
                    </th>
                    <th className="p-3">Học phần</th>
                    <th className="p-3 w-24 text-center">Số TC</th>
                    <th className="p-3 w-28 text-center">Hệ 10</th>
                    <th className="p-3 w-32 text-center">Điểm chữ</th>
                    <th className="p-3 w-20 text-center">Hệ 4</th>
                    <th className="p-3 w-12" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredSubjects.map((sub) => (
                    <tr
                      key={sub.id}
                      className={
                        sub.included
                          ? "hover:bg-muted/40 transition-colors"
                          : "bg-muted/30 opacity-65"
                      }
                    >
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          checked={sub.included}
                          onChange={(e) =>
                            handleUpdateSubject(sub.id, {
                              included: e.target.checked,
                            })
                          }
                          aria-label={`Tính GPA cho ${sub.name}`}
                          className="size-4 accent-primary cursor-pointer"
                        />
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-foreground">
                          {sub.name}
                        </div>
                        {sub.code && (
                          <div className="font-mono text-[11px] text-muted-foreground">
                            {sub.code}
                          </div>
                        )}
                      </td>
                      <td className="p-3 text-center">
                        <Input
                          type="number"
                          step="0.5"
                          min="0.5"
                          max="15"
                          value={sub.credits}
                          onChange={(e) => {
                            const c = parseFloat(e.target.value);
                            if (Number.isFinite(c) && c > 0) {
                              handleUpdateSubject(sub.id, { credits: c });
                            }
                          }}
                          className="h-8 w-16 mx-auto text-center text-xs px-1.5"
                          aria-label={`Số tín chỉ của ${sub.name}`}
                        />
                      </td>
                      <td className="p-3 text-center">
                        <Input
                          type="number"
                          step="0.1"
                          min="0"
                          max="10"
                          placeholder="—"
                          value={sub.score10 ?? ""}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (raw === "") {
                              handleUpdateSubject(sub.id, { score10: null });
                              return;
                            }
                            const n = parseFloat(raw);
                            if (Number.isFinite(n) && n >= 0 && n <= 10) {
                              handleUpdateSubject(sub.id, {
                                score10: Math.round(n * 10) / 10,
                                letter: score10ToLetter(n),
                              });
                            }
                          }}
                          className="h-8 w-20 mx-auto text-center text-xs px-1.5"
                          aria-label={`Điểm hệ 10 của ${sub.name}`}
                        />
                      </td>
                      <td className="p-3 text-center">
                        <Select
                          value={sub.letter}
                          onValueChange={(v) =>
                            handleUpdateSubject(sub.id, {
                              letter: v as LetterGrade,
                              score10: null,
                            })
                          }
                        >
                          <SelectTrigger className="h-8 w-24 mx-auto text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {LETTER_GRADES.map((g) => (
                              <SelectItem key={g} value={g}>
                                {g}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="p-3 text-center font-bold tabular-nums text-primary">
                        {letterToScore4(sub.letter).toFixed(1)}
                      </td>
                      <td className="p-3 text-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteSubject(sub.id)}
                          aria-label={`Xóa ${sub.name}`}
                          className="size-8 text-muted-foreground hover:text-rose-600"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
