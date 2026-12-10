"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  FileText,
  Filter,
  Trash2,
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
import { ScheduleExport } from "./_components/schedule-export";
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
  const [editing, setEditing] = useState(false);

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
      setEditing(false);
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

  const showInput = editing || courses.length === 0;

  const totalCredits = useMemo(
    () => courses.reduce((sum, c) => sum + c.credits, 0),
    [courses],
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 md:py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Thời khóa biểu
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {courses.length > 0
              ? `${courses.length} môn · ${totalCredits} tín chỉ${
                  conflicts.length > 0 ? ` · ${conflicts.length} cặp trùng lịch` : ""
                }`
              : "Dán bảng kết quả ĐKHP để tạo thời khóa biểu theo tuần."}
          </p>
        </div>
        {courses.length > 0 && (
          <ScheduleExport
            visibleCourses={visibleCourses}
            allCourses={courses}
            conflicts={conflicts}
          />
        )}
      </div>

      {courses.length > 0 && !showInput && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setEditing(true)}
        >
          <FileText className="size-3.5" />
          Dán lại dữ liệu
        </Button>
      )}

      {showInput && (
        <Card>
          <CardContent className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="schedule-raw-input"
                className="text-sm font-semibold text-foreground"
              >
                Dán dữ liệu từ trang ĐKHP
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleLoadSample}
                >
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
              className="resize-y font-mono text-xs"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button type="button" onClick={handleParse}>
                Tạo thời khóa biểu
              </Button>
              {(rawText || courses.length > 0) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleClear}
                  className="text-destructive"
                >
                  <Trash2 className="size-3.5" />
                  Xóa dữ liệu
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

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
              Lịch tuần
            </TabsTrigger>
            <TabsTrigger value="table">
              <FileText className="size-4" />
              Danh sách môn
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
