"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  GraduationCap,
  Info,
  ListChecks,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  LETTER_GRADES,
  calculateGpaSummary,
  computeSemesterStats,
  isNonGpaCourse,
  letterToScore4,
  score10ToLetter,
} from "@/lib/tools/gpa-calculator/engine";
import {
  GPA_SAMPLE_DATA,
  mergeGradeSubjects,
  parseGradesText,
} from "@/lib/tools/gpa-calculator/parser";
import type {
  GpaSubject,
  LetterGrade,
  ParseGradesResult,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DocumentImportZone } from "@/components/shared/document-import-zone";
import { GradeScaleDialog } from "./_components/grade-scale-dialog";
import { PasteGradesDialog } from "./_components/paste-grades-dialog";
import { TargetPredictorCard } from "./_components/target-predictor-card";
import { RetakeAdvisorPanel } from "./_components/retake-advisor-panel";
import { AnalyticsPanel } from "./_components/analytics-panel";

interface LegacyInProgress {
  id: string;
  code?: string;
  semester?: string;
  name: string;
  credits: number;
  projectedLetter: LetterGrade;
}

interface StoredGpa {
  subjects: GpaSubject[];
  /** Trường cũ từ bản trước — tự động migrate gộp vào subjects với isProjected = true */
  inProgress?: LegacyInProgress[];
  programTotalCredits?: number;
  hasDisciplineWarning?: boolean;
  targetGpa: number;
  updatedAt: string;
}

interface StoredScheduleLite {
  courses?: { code?: string; name: string; credits: number }[];
}

type StatusFilter = "all" | "graded" | "projected";

export default function GpaCalculatorPage() {
  const [subjects, setSubjects] = useState<GpaSubject[]>([]);
  const [programTotalCredits, setProgramTotalCredits] = useState(130);
  const [hasDisciplineWarning, setHasDisciplineWarning] = useState(false);
  const [targetGpa, setTargetGpa] = useState(3.2);
  const [hydrated, setHydrated] = useState(false);

  // Form thêm môn nhanh
  const [newName, setNewName] = useState("");
  const [newCredits, setNewCredits] = useState("3");
  const [newScore10, setNewScore10] = useState("");
  const [newLetter, setNewLetter] = useState<LetterGrade>("A");
  const [newIsProjected, setNewIsProjected] = useState(false);

  // Tìm kiếm, bộ lọc, gom học kỳ & thông báo
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [groupBySemester, setGroupBySemester] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);

  useEffect(() => {
    const hydrate = () => {
      const saved = readStorage<StoredGpa | null>(STORAGE_KEYS.gpa, null);
      if (saved && Array.isArray(saved.subjects)) {
        let loaded = saved.subjects;
        // Tự động migrate dữ liệu inProgress cũ (nếu có) vào chung danh sách subjects
        if (Array.isArray(saved.inProgress) && saved.inProgress.length > 0) {
          const migrated: GpaSubject[] = saved.inProgress.map((ip) => ({
            id: ip.id,
            code: ip.code,
            semester: ip.semester,
            name: ip.name,
            credits: ip.credits,
            score10: null,
            letter: ip.projectedLetter ?? "B+",
            included: !isNonGpaCourse(ip.name),
            isRetake: false,
            isProjected: true,
          }));
          loaded = mergeGradeSubjects(loaded, migrated).subjects;
        }
        setSubjects(loaded);
        if (typeof saved.programTotalCredits === "number") {
          setProgramTotalCredits(saved.programTotalCredits);
        }
        if (typeof saved.hasDisciplineWarning === "boolean") {
          setHasDisciplineWarning(saved.hasDisciplineWarning);
        }
        if (typeof saved.targetGpa === "number") setTargetGpa(saved.targetGpa);
      }
      setHydrated(true);
    };
    hydrate();
    window.addEventListener(STORAGE_CHANGE_EVENT, hydrate);
    return () => window.removeEventListener(STORAGE_CHANGE_EVENT, hydrate);
  }, []);

  const persist = useCallback(
    (patch: Partial<StoredGpa>) => {
      if (!hydrated) return;
      writeStorage<StoredGpa>(STORAGE_KEYS.gpa, {
        subjects: patch.subjects ?? subjects,
        programTotalCredits: patch.programTotalCredits ?? programTotalCredits,
        hasDisciplineWarning:
          patch.hasDisciplineWarning ?? hasDisciplineWarning,
        targetGpa: patch.targetGpa ?? targetGpa,
        updatedAt: new Date().toISOString(),
      });
    },
    [hasDisciplineWarning, hydrated, programTotalCredits, subjects, targetGpa],
  );

  const projectedCount = useMemo(
    () => subjects.filter((s) => s.isProjected).length,
    [subjects],
  );
  const gradedCount = subjects.length - projectedCount;

  // GPA thực tế (chỉ các môn đã có điểm)
  const actualSummary = useMemo(
    () =>
      calculateGpaSummary(subjects, {
        programTotalCredits,
        hasDisciplineWarning,
        includeProjected: false,
      }),
    [subjects, programTotalCredits, hasDisciplineWarning],
  );

  // GPA dự kiến (bao gồm cả các môn đang học kỳ này)
  const projectedSummary = useMemo(
    () =>
      calculateGpaSummary(subjects, {
        programTotalCredits,
        hasDisciplineWarning,
        includeProjected: true,
      }),
    [subjects, programTotalCredits, hasDisciplineWarning],
  );

  const filteredSubjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return subjects.filter((s) => {
      if (statusFilter === "graded" && s.isProjected) return false;
      if (statusFilter === "projected" && !s.isProjected) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.code?.toLowerCase().includes(q) ?? false) ||
        (s.semester?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [subjects, query, statusFilter]);

  const handleImport = useCallback(
    (result: ParseGradesResult, mode: "replace" | "append") => {
      setImportWarnings(result.warnings);
      if (result.subjects.length === 0) {
        setImportNotice(null);
        return;
      }

      let nextSubjects: GpaSubject[];
      let addedCount = result.subjects.length;
      let skippedDuplicates = result.skippedDuplicates;
      let mergedRetakes = result.mergedRetakes;

      if (mode === "replace") {
        nextSubjects = result.subjects;
      } else {
        const merged = mergeGradeSubjects(subjects, result.subjects);
        nextSubjects = merged.subjects;
        addedCount = merged.addedCount;
        skippedDuplicates += merged.skippedDuplicates;
        mergedRetakes += merged.mergedRetakes;
      }

      setSubjects(nextSubjects);
      persist({ subjects: nextSubjects });

      const details: string[] = [];
      if (result.projectedCount > 0) {
        details.push(
          `gồm ${result.projectedCount} môn đang học kỳ này (mặc định dự kiến B+, có thể chỉnh trực tiếp)`,
        );
      }
      if (skippedDuplicates > 0) {
        details.push(`bỏ qua ${skippedDuplicates} dòng trùng do chụp gối ảnh`);
      }
      if (mergedRetakes > 0) {
        details.push(`phát hiện ${mergedRetakes} môn học lại/cải thiện`);
      }

      setImportNotice(
        `Đã ${mode === "replace" ? "nhập" : "gộp thêm"} ${addedCount} học phần${
          details.length > 0 ? ` (${details.join("; ")})` : ""
        }.`,
      );
    },
    [persist, subjects],
  );

  const handleImportFromSchedule = () => {
    const saved = readStorage<StoredScheduleLite | null>(
      STORAGE_KEYS.schedule,
      null,
    );
    const courses = Array.isArray(saved?.courses) ? saved.courses : [];
    if (courses.length === 0) {
      setImportNotice(
        "Chưa tìm thấy môn nào trong Thời Khóa Biểu. Hãy parse TKB trước ở trang Thời Khóa Biểu.",
      );
      return;
    }

    const incoming: GpaSubject[] = courses
      .filter((c) => c.name && c.credits > 0)
      .map((c, idx) => ({
        id: `tkb-${Date.now()}-${idx}`,
        code: c.code,
        name: c.name,
        credits: c.credits,
        score10: null,
        letter: "B+",
        included: !isNonGpaCourse(c.name),
        isRetake: false,
        isProjected: true,
      }));

    const merged = mergeGradeSubjects(subjects, incoming);
    setSubjects(merged.subjects);
    persist({ subjects: merged.subjects });
    setImportNotice(
      merged.addedCount > 0
        ? `Đã gộp ${merged.addedCount} môn từ Thời Khóa Biểu hiện tại vào bảng điểm (trạng thái Đang học / Dự kiến).`
        : "Các môn trong Thời Khóa Biểu đã có sẵn trong bảng điểm.",
    );
  };

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newName.trim();
    const credits = parseFloat(newCredits);
    if (!trimmedName || !Number.isFinite(credits) || credits <= 0) return;

    const parsed10 =
      !newIsProjected && newScore10.trim() !== ""
        ? parseFloat(newScore10.replace(",", "."))
        : null;
    const valid10 =
      parsed10 !== null &&
      Number.isFinite(parsed10) &&
      parsed10 >= 0 &&
      parsed10 <= 10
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
      isRetake: !newIsProjected && letter === "F",
      isProjected: newIsProjected,
    };

    const next = [item, ...subjects];
    setSubjects(next);
    persist({ subjects: next });
    setNewName("");
    setNewScore10("");
  };

  const handleUpdateSubject = (id: string, patch: Partial<GpaSubject>) => {
    const next = subjects.map((s) => (s.id === id ? { ...s, ...patch } : s));
    setSubjects(next);
    persist({ subjects: next });
  };

  const handleDeleteSubject = (id: string) => {
    const next = subjects.filter((s) => s.id !== id);
    setSubjects(next);
    persist({ subjects: next });
  };

  const handleLoadSample = () => {
    const result = parseGradesText(GPA_SAMPLE_DATA);
    handleImport(result, "replace");
  };

  const handleClearAll = () => {
    setSubjects([]);
    setImportNotice(null);
    setImportWarnings([]);
    removeStorage(STORAGE_KEYS.gpa);
  };

  const semesterGpaMap = useMemo(() => {
    const map = new Map<string, { gpa4: number; credits: number }>();
    for (const st of computeSemesterStats(subjects)) {
      map.set(st.semester, { gpa4: st.gpa4, credits: st.credits });
    }
    return map;
  }, [subjects]);

  const groupedSections = useMemo(() => {
    if (!groupBySemester) {
      return [{ key: "__all__", label: "", subjects: filteredSubjects }];
    }
    const groups = new Map<string, GpaSubject[]>();
    for (const s of filteredSubjects) {
      const sem = s.semester?.trim() || "Chưa phân học kỳ";
      const list = groups.get(sem) ?? [];
      list.push(s);
      groups.set(sem, list);
    }
    const semRank = (sem: string): number => {
      const m = sem.match(/^(\d+)\/(\d{4})/);
      if (!m) return -1;
      return parseInt(m[2], 10) * 10 + parseInt(m[1], 10);
    };
    return Array.from(groups.entries())
      .sort(([a], [b]) => semRank(b) - semRank(a))
      .map(([sem, list]) => ({ key: sem, label: sem, subjects: list }));
  }, [filteredSubjects, groupBySemester]);

  const deltaGpa =
    Math.round((projectedSummary.gpa4 - actualSummary.gpa4) * 100) / 100;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 md:py-8 space-y-6">
      {/* Header */}
      <Card>
        <CardContent className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2.5">
              <GraduationCap className="size-6 text-primary shrink-0" />
              Tính Điểm GPA, Quỹ Hạ Bằng 5% &amp; Tư Vấn Học Cải Thiện (DUT)
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Quản lý chung cả môn đã có điểm &amp; môn đang học kỳ này — tự khử
              trùng lặp nhiều ảnh, xét hạ bằng 5% và tối ưu môn cần cải thiện.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PasteGradesDialog onImport={handleImport} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleImportFromSchedule}
            >
              <Calendar className="size-3.5" />
              Lấy môn từ TKB
            </Button>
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

      {/* Bento Summary (Actual + Projected side-by-side) + Program / 5% Downgrade Predictor */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6 grid gap-4 sm:grid-cols-3">
          <Card className="border-primary/25 bg-linear-to-br from-primary/10 via-card to-card">
            <CardContent className="p-5 flex flex-col justify-between h-full">
              <span className="text-xs font-semibold uppercase text-primary">
                GPA Thực tế (Hệ 4)
              </span>
              <div className="mt-3 space-y-1.5">
                <p className="text-4xl font-bold tracking-tight tabular-nums text-foreground">
                  {actualSummary.gpa4.toFixed(2)}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge
                    variant={
                      actualSummary.isDowngraded ? "destructive" : "default"
                    }
                  >
                    {actualSummary.effectiveDegree}
                  </Badge>
                  {actualSummary.isDowngraded && (
                    <span className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                      (hạ từ {actualSummary.classification})
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  TB hệ 10: {actualSummary.gpa10.toFixed(2)} ({actualSummary.countedCredits} TC)
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className={projectedCount > 0 ? "border-emerald-500/30 bg-emerald-500/5" : ""}>
            <CardContent className="p-5 flex flex-col justify-between h-full">
              <span className="text-xs font-semibold uppercase text-emerald-700 dark:text-emerald-400">
                GPA Dự kiến (+kỳ này)
              </span>
              <div className="mt-3 space-y-1.5">
                <div className="flex items-baseline gap-1.5">
                  <p className="text-4xl font-bold tracking-tight tabular-nums text-foreground">
                    {projectedSummary.gpa4.toFixed(2)}
                  </p>
                  {projectedCount > 0 && deltaGpa !== 0 && (
                    <span
                      className={`text-xs font-bold tabular-nums ${
                        deltaGpa > 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {deltaGpa > 0 ? `+${deltaGpa.toFixed(2)}` : deltaGpa.toFixed(2)}
                    </span>
                  )}
                </div>
                <Badge
                  variant={
                    projectedSummary.isDowngraded ? "destructive" : "success"
                  }
                >
                  {projectedSummary.effectiveDegree}
                </Badge>
                <p className="text-[11px] text-muted-foreground">
                  {projectedCount > 0
                    ? `Gộp thêm ${projectedCount} môn kỳ này`
                    : "Chưa có môn kỳ này"}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 flex flex-col justify-between h-full">
              <span className="text-xs font-semibold uppercase text-muted-foreground">
                Tiến độ CTĐT
              </span>
              <div className="mt-3">
                <p className="text-4xl font-bold tracking-tight tabular-nums text-foreground">
                  {projectedSummary.passedCountedCredits}
                  <span className="text-base font-normal text-muted-foreground">
                    /{programTotalCredits}
                  </span>
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  Còn {projectedSummary.remainingCredits} TC (
                  {projectedSummary.progressPercent}%)
                </p>
                {projectedCount > 0 && (
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Đã qua: {actualSummary.passedCountedCredits} TC
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-6">
          <TargetPredictorCard
            summary={projectedSummary}
            programTotalCredits={programTotalCredits}
            hasDisciplineWarning={hasDisciplineWarning}
            targetGpa={targetGpa}
            onChangeProgramCredits={(val) => {
              setProgramTotalCredits(val);
              persist({ programTotalCredits: val });
            }}
            onChangeDiscipline={(val) => {
              setHasDisciplineWarning(val);
              persist({ hasDisciplineWarning: val });
            }}
            onChangeTarget={(val) => {
              setTargetGpa(val);
              persist({ targetGpa: val });
            }}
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

      {/* Clean 3-Tab Workspace */}
      <Tabs defaultValue="grades" className="space-y-4">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="grades">
            <ListChecks className="size-4" />
            Bảng điểm ({subjects.length})
            {projectedCount > 0 && (
              <Badge variant="default" className="ml-0.5">
                +{projectedCount} kỳ này
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="advisor">
            <Sparkles className="size-4" />
            Tư vấn học cải thiện
          </TabsTrigger>
          <TabsTrigger value="analytics">
            <BarChart3 className="size-4" />
            Phân tích &amp; Biểu đồ
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Unified Multi-Image Scan + Manual Add + Unified Grade Table */}
        <TabsContent value="grades" className="space-y-4">
          <Card>
            <CardContent className="p-5 sm:p-6">
              <DocumentImportZone
                mode="grades"
                multiple
                onExtracted={(res) => {
                  const parsed = parseGradesText(res.tsv);
                  handleImport(parsed, "append");
                }}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-sm font-semibold">
                  Thêm học phần thủ công
                </CardTitle>
                <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsProjected}
                    onChange={(e) => setNewIsProjected(e.target.checked)}
                    className="size-3.5 accent-primary"
                  />
                  <span>Môn đang học kỳ này (dự kiến)</span>
                </label>
              </div>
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
                    Điểm hệ 10
                  </label>
                  <Input
                    id="new-subject-score10"
                    type="number"
                    step="0.1"
                    min="0"
                    max="10"
                    placeholder={newIsProjected ? "Dự kiến" : "VD: 8.5"}
                    disabled={newIsProjected}
                    value={newIsProjected ? "" : newScore10}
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
                    {newIsProjected ? "Điểm dự kiến" : "Điểm chữ"}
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

          <Card>
            <CardContent className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-full sm:w-64">
                    <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      placeholder="Tìm tên, mã môn, học kỳ..."
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      className="pl-9 h-9 text-xs"
                    />
                  </div>

                  {/* Quick filter pills */}
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant={statusFilter === "all" ? "default" : "secondary"}
                      onClick={() => setStatusFilter("all")}
                    >
                      Tất cả ({subjects.length})
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={
                        statusFilter === "graded" ? "default" : "secondary"
                      }
                      onClick={() => setStatusFilter("graded")}
                    >
                      Đã có điểm ({gradedCount})
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={
                        statusFilter === "projected" ? "default" : "secondary"
                      }
                      onClick={() => setStatusFilter("projected")}
                    >
                      Kỳ này ({projectedCount})
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={groupBySemester ? "default" : "outline"}
                      onClick={() => setGroupBySemester((prev) => !prev)}
                    >
                      Gom theo học kỳ
                    </Button>
                  </div>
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
                    Xóa toàn bộ
                  </Button>
                )}
              </div>

              {filteredSubjects.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground space-y-2">
                  <GraduationCap className="size-10 mx-auto opacity-40" />
                  <p className="text-sm">
                    {subjects.length === 0
                      ? 'Chưa có học phần nào. Chọn/dán nhiều ảnh bảng điểm, bấm "Dán bảng điểm SV" hoặc "Dữ liệu mẫu".'
                      : "Không tìm thấy học phần phù hợp với bộ lọc."}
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
                        <th
                          className="p-3 w-16 text-center"
                          title="Đánh dấu môn đã học lại hoặc cải thiện (tính vào quỹ 5%)"
                        >
                          Học lại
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
                      {groupedSections.map((section) => {
                        const semInfo = section.label
                          ? semesterGpaMap.get(section.label)
                          : undefined;
                        return (
                          <FragmentRows
                            key={section.key}
                            section={section}
                            semInfo={semInfo}
                            onUpdate={handleUpdateSubject}
                            onDelete={handleDeleteSubject}
                          />
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: 0/1 Knapsack Retake Advisor (incorporating current-semester data) */}
        <TabsContent value="advisor">
          <RetakeAdvisorPanel
            subjects={subjects}
            targetGpa={targetGpa}
            programTotalCredits={programTotalCredits}
            hasDisciplineWarning={hasDisciplineWarning}
          />
        </TabsContent>

        {/* Tab 3: Analytics & Radar */}
        <TabsContent value="analytics">
          <AnalyticsPanel
            subjects={subjects}
            summary={projectedSummary}
            programTotalCredits={programTotalCredits}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function InlineNumberInput({
  value,
  placeholder,
  min,
  max,
  step,
  allowEmpty = false,
  className,
  ariaLabel,
  onCommit,
}: {
  value: number | null;
  placeholder?: string;
  min: number;
  max: number;
  step: string;
  allowEmpty?: boolean;
  className: string;
  ariaLabel: string;
  onCommit: (next: number | null) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <Input
      type="number"
      step={step}
      min={min}
      max={max}
      placeholder={placeholder}
      value={draft ?? (value !== null ? String(value) : "")}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw === "" && allowEmpty) {
          onCommit(null);
          return;
        }
        const n = parseFloat(raw.replace(",", "."));
        if (Number.isFinite(n) && n >= min && n <= max) {
          onCommit(Math.round(n * 10) / 10);
        }
      }}
      onBlur={() => setDraft(null)}
      className={className}
      aria-label={ariaLabel}
    />
  );
}

function FragmentRows({
  section,
  semInfo,
  onUpdate,
  onDelete,
}: {
  section: { key: string; label: string; subjects: GpaSubject[] };
  semInfo?: { gpa4: number; credits: number };
  onUpdate: (id: string, patch: Partial<GpaSubject>) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <Fragment>
      {section.label && (
        <tr className="bg-muted/70">
          <td colSpan={8} className="px-3 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-foreground">
              <span>
                {section.label === "Chưa phân học kỳ"
                  ? section.label
                  : `Học kỳ ${section.label}`}
              </span>
              {semInfo && (
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">{semInfo.credits} TC</Badge>
                  <Badge variant="default">
                    GPA kỳ: {semInfo.gpa4.toFixed(2)}
                  </Badge>
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
      {section.subjects.map((sub) => (
        <tr
          key={sub.id}
          className={
            !sub.included
              ? "bg-muted/30 opacity-65"
              : sub.isProjected
                ? "bg-primary/5 hover:bg-primary/10 transition-colors"
                : "hover:bg-muted/40 transition-colors"
          }
        >
          <td className="p-3 text-center">
            <input
              type="checkbox"
              checked={sub.included}
              onChange={(e) => onUpdate(sub.id, { included: e.target.checked })}
              aria-label={`Tính GPA cho ${sub.name}`}
              className="size-4 accent-primary cursor-pointer"
            />
          </td>
          <td className="p-3 text-center">
            <input
              type="checkbox"
              checked={Boolean(
                !sub.isProjected && (sub.isRetake || sub.letter === "F"),
              )}
              disabled={Boolean(sub.isProjected || sub.letter === "F")}
              onChange={(e) => onUpdate(sub.id, { isRetake: e.target.checked })}
              aria-label={`Đánh dấu học lại/cải thiện cho ${sub.name}`}
              className="size-4 accent-amber-500 cursor-pointer disabled:opacity-40"
            />
          </td>
          <td className="p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-foreground">{sub.name}</span>
              <button
                type="button"
                onClick={() =>
                  onUpdate(sub.id, {
                    isProjected: !sub.isProjected,
                    score10: !sub.isProjected ? null : sub.score10,
                  })
                }
                title="Bấm để chuyển đổi trạng thái Đang học (Dự kiến) ↔ Đã chốt"
                className="cursor-pointer"
              >
                {sub.isProjected ? (
                  <Badge variant="default" className="text-[10px] px-1.5 py-0">
                    Đang học · Dự kiến
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="text-[10px] px-1.5 py-0 opacity-60 hover:opacity-100"
                  >
                    Đã chốt
                  </Badge>
                )}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground mt-0.5">
              {sub.code && <span className="font-mono">{sub.code}</span>}
              {sub.semester && <span>· Kỳ {sub.semester}</span>}
            </div>
          </td>
          <td className="p-3 text-center">
            <InlineNumberInput
              value={sub.credits}
              min={0.5}
              max={15}
              step="0.5"
              className="h-8 w-16 mx-auto text-center text-xs px-1.5"
              ariaLabel={`Số tín chỉ của ${sub.name}`}
              onCommit={(c) => {
                if (c !== null && c > 0) onUpdate(sub.id, { credits: c });
              }}
            />
          </td>
          <td className="p-3 text-center">
            <InlineNumberInput
              value={sub.score10}
              placeholder={sub.isProjected ? "Dự kiến" : "—"}
              min={0}
              max={10}
              step="0.1"
              allowEmpty
              className="h-8 w-20 mx-auto text-center text-xs px-1.5"
              ariaLabel={`Điểm hệ 10 của ${sub.name}`}
              onCommit={(n) => {
                if (n === null) {
                  onUpdate(sub.id, { score10: null });
                } else {
                  onUpdate(sub.id, {
                    score10: n,
                    letter: score10ToLetter(n),
                    isProjected: false,
                  });
                }
              }}
            />
          </td>
          <td className="p-3 text-center">
            <Select
              value={sub.letter}
              onValueChange={(v) =>
                onUpdate(sub.id, {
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
              onClick={() => onDelete(sub.id)}
              aria-label={`Xóa ${sub.name}`}
              className="size-8 text-muted-foreground hover:text-rose-600"
            >
              <Trash2 className="size-3.5" />
            </Button>
          </td>
        </tr>
      ))}
    </Fragment>
  );
}
