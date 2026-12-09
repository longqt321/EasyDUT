"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  FileText,
  Filter,
  Sparkles,
  Trash2,
  Zap,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { parseScheduleText } from "@/lib/tools/schedule-parser/parser";
import {
  detectScheduleConflicts,
  filterCoursesByWeek,
  getAvailableWeeks,
} from "@/lib/tools/schedule-parser/schedule-engine";
import {
  SCHEDULE_SAMPLE_DATA,
  getDayLabel,
} from "@/lib/tools/schedule-parser/constants";
import type {
  Course,
  ParseWarning,
} from "@/lib/tools/schedule-parser/types";
import {
  STORAGE_CHANGE_EVENT,
  STORAGE_KEYS,
  readStorage,
  removeStorage,
  writeStorage,
} from "@/lib/shared/storage";
import { ScheduleGrid } from "./_components/schedule-grid";
import { ScheduleMobileAgenda } from "./_components/schedule-mobile-agenda";
import { ScheduleTable } from "./_components/schedule-table";
import { ScheduleHelpDialog } from "./_components/help-dialog";
import { DocumentImportZone } from "@/components/shared/document-import-zone";

interface StoredSchedule {
  rawText: string;
  courses: Course[];
  updatedAt: string;
}

export default function ScheduleParserPage() {
  const [rawText, setRawText] = useState("");
  const [courses, setCourses] = useState<Course[]>([]);
  const [warnings, setWarnings] = useState<ParseWarning[]>([]);
  const [selectedWeek, setSelectedWeek] = useState<string>("all");

  // Load saved schedule from localStorage on mount & backup restore
  useEffect(() => {
    const hydrate = () => {
      const saved = readStorage<StoredSchedule | null>(
        STORAGE_KEYS.schedule,
        null,
      );
      if (saved && Array.isArray(saved.courses)) {
        setRawText(saved.rawText ?? "");
        setCourses(saved.courses);
      }
    };
    hydrate();
    window.addEventListener(STORAGE_CHANGE_EVENT, hydrate);
    return () => window.removeEventListener(STORAGE_CHANGE_EVENT, hydrate);
  }, []);

  const runParse = useCallback((text: string) => {
    const result = parseScheduleText(text);
    setCourses(result.courses);
    setWarnings(result.warnings);
    setSelectedWeek("all");
    if (result.courses.length > 0) {
      writeStorage<StoredSchedule>(STORAGE_KEYS.schedule, {
        rawText: text,
        courses: result.courses,
        updatedAt: new Date().toISOString(),
      });
    }
  }, []);

  const handleParse = useCallback(() => {
    runParse(rawText);
  }, [rawText, runParse]);

  const handleLoadSample = useCallback(() => {
    setRawText(SCHEDULE_SAMPLE_DATA);
    runParse(SCHEDULE_SAMPLE_DATA);
  }, [runParse]);

  const handleClear = useCallback(() => {
    setRawText("");
    setCourses([]);
    setWarnings([]);
    setSelectedWeek("all");
    removeStorage(STORAGE_KEYS.schedule);
  }, []);

  const availableWeeks = useMemo(() => getAvailableWeeks(courses), [courses]);
  const weekNumber =
    selectedWeek === "all" ? null : parseInt(selectedWeek, 10);

  const visibleCourses = useMemo(
    () => filterCoursesByWeek(courses, weekNumber),
    [courses, weekNumber],
  );

  const conflicts = useMemo(
    () => detectScheduleConflicts(courses, weekNumber),
    [courses, weekNumber],
  );

  const totalCredits = useMemo(
    () => courses.reduce((sum, c) => sum + c.credits, 0),
    [courses],
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 md:py-8 space-y-6">
      {/* Header Bento Card */}
      <Card>
        <CardContent className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2.5">
              <Calendar className="size-6 text-primary shrink-0" />
              Trình Parse &amp; Thời Khóa Biểu Tự Động
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Dán bảng kết quả ĐKHP DUT để tạo TKB theo tuần, xem khung giờ
              chuẩn và phát hiện trùng tiết ngay lập tức.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0">
            <div className="rounded-xl border border-primary/20 bg-primary/5 px-3.5 py-2 text-center">
              <span className="block text-[11px] font-semibold text-primary uppercase">
                Số môn
              </span>
              <span className="text-lg font-bold text-foreground">
                {courses.length}
              </span>
            </div>
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-2 text-center">
              <span className="block text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase">
                Tín chỉ
              </span>
              <span className="text-lg font-bold text-foreground">
                {totalCredits}
              </span>
            </div>
            <div
              className={`rounded-xl border px-3.5 py-2 text-center ${
                conflicts.length > 0
                  ? "border-rose-500/30 bg-rose-500/10"
                  : "border-border bg-muted/50"
              }`}
            >
              <span
                className={`block text-[11px] font-semibold uppercase ${
                  conflicts.length > 0
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-muted-foreground"
                }`}
              >
                Trùng lịch
              </span>
              <span className="text-lg font-bold text-foreground">
                {conflicts.length}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Input Card */}
      <Card>
        <CardContent className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="schedule-raw-input"
              className="flex items-center gap-2 text-sm font-semibold text-foreground"
            >
              <FileText className="size-4 text-primary" />
              Dán dữ liệu từ trang ĐKHP
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleLoadSample}
              >
                <Sparkles className="size-3.5" />
                Dùng dữ liệu mẫu
              </Button>
              <ScheduleHelpDialog />
            </div>
          </div>

          <DocumentImportZone
            mode="schedule"
            onExtracted={(res) => {
              setRawText(res.tsv);
              runParse(res.tsv);
            }}
          />

          <Textarea
            id="schedule-raw-input"
            rows={5}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={SCHEDULE_SAMPLE_DATA}
            className="font-mono text-xs resize-y"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button type="button" size="lg" onClick={handleParse}>
              <Zap className="size-4" />
              Xử lý &amp; Tạo Thời Khóa Biểu
            </Button>

            {(rawText || courses.length > 0) && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleClear}
                className="text-rose-600 hover:text-rose-700 dark:text-rose-400"
              >
                <Trash2 className="size-3.5" />
                Xóa dữ liệu
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Parser Warnings */}
      {warnings.length > 0 && (
        <Alert variant="warning">
          <AlertTriangle className="size-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Lưu ý khi phân tích dữ liệu:</p>
            <ul className="list-disc pl-4 space-y-0.5 text-xs">
              {warnings.map((w, idx) => (
                <li key={idx}>{w.message}</li>
              ))}
            </ul>
          </div>
        </Alert>
      )}

      {/* Conflict Alert */}
      {conflicts.length > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="size-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">
              Phát hiện {conflicts.length} cặp môn trùng lịch học:
            </p>
            <ul className="list-disc pl-4 space-y-0.5 text-xs">
              {conflicts.map((cf, idx) => (
                <li key={idx}>
                  <strong>{cf.courses[0].name}</strong> trùng với{" "}
                  <strong>{cf.courses[1].name}</strong> vào{" "}
                  {getDayLabel(cf.day)} (Tiết {cf.startPeriod}–{cf.endPeriod})
                  {cf.sharedWeeks.length > 0
                    ? ` · Tuần trùng: ${cf.sharedWeeks.join(", ")}`
                    : ""}
                </li>
              ))}
            </ul>
          </div>
        </Alert>
      )}

      {/* Tabs & Week Filter */}
      <Tabs defaultValue="grid" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="grid">
              <Calendar className="size-4" />
              Lịch Thời Khóa Biểu
            </TabsTrigger>
            <TabsTrigger value="table">
              <FileText className="size-4" />
              Danh Sách Môn Học
              <Badge variant="default" className="ml-0.5">
                {visibleCourses.length}
              </Badge>
            </TabsTrigger>
          </TabsList>

          {availableWeeks.length > 0 && (
            <div className="flex items-center gap-2">
              <Filter className="size-4 text-muted-foreground" />
              <Select value={selectedWeek} onValueChange={setSelectedWeek}>
                <SelectTrigger className="w-40" aria-label="Lọc theo tuần học">
                  <SelectValue placeholder="Tất cả tuần" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả tuần</SelectItem>
                  {availableWeeks.map((w) => (
                    <SelectItem key={w} value={String(w)}>
                      Tuần {w}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <TabsContent value="grid">
          {visibleCourses.length > 0 ? (
            <>
              <ScheduleGrid courses={visibleCourses} conflicts={conflicts} />
              <ScheduleMobileAgenda
                courses={visibleCourses}
                conflicts={conflicts}
              />
            </>
          ) : (
            <EmptyScheduleState hasCourses={courses.length > 0} />
          )}
        </TabsContent>

        <TabsContent value="table">
          {visibleCourses.length > 0 ? (
            <ScheduleTable courses={visibleCourses} />
          ) : (
            <EmptyScheduleState hasCourses={courses.length > 0} />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function EmptyScheduleState({ hasCourses }: { hasCourses: boolean }) {
  return (
    <Card>
      <CardContent className="py-12 text-center text-muted-foreground space-y-2">
        <Calendar className="size-10 mx-auto opacity-40" />
        <p className="text-sm">
          {hasCourses
            ? "Không có môn học nào diễn ra trong tuần đã chọn."
            : 'Chưa có dữ liệu. Dán bảng ĐKHP ở trên hoặc bấm "Dùng dữ liệu mẫu" để xem thử.'}
        </p>
      </CardContent>
    </Card>
  );
}
