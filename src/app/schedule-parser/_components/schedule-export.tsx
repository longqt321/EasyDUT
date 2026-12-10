"use client";

import { useEffect, useRef, useState } from "react";
import { isMonday, parseISO } from "date-fns";
import { saveAs } from "file-saver";
import { toPng } from "html-to-image";
import { CalendarPlus, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { readStorage, writeStorage } from "@/lib/shared/storage";
import { buildScheduleIcs } from "@/lib/tools/schedule-parser/ics";
import type {
  Course,
  ScheduleConflict,
} from "@/lib/tools/schedule-parser/types";
import { ScheduleGrid } from "./schedule-grid";

const WEEK1_KEY = "easydut:schedule-week1:v1";

interface ScheduleExportProps {
  /** Môn đang hiển thị (đã lọc theo tuần) — dùng cho ảnh PNG */
  visibleCourses: Course[];
  /** Toàn bộ môn — dùng cho file .ics */
  allCourses: Course[];
  conflicts: ScheduleConflict[];
}

export function ScheduleExport({
  visibleCourses,
  allCourses,
  conflicts,
}: ScheduleExportProps) {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [week1, setWeek1] = useState(() => readStorage<string>(WEEK1_KEY, ""));
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!exporting || !exportRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        const dataUrl = await toPng(exportRef.current!, {
          pixelRatio: 2,
          backgroundColor: getComputedStyle(document.body).backgroundColor,
        });
        if (!cancelled) saveAs(dataUrl, "thoi-khoa-bieu-dut.png");
      } catch {
        if (!cancelled) setError("Không tạo được ảnh. Hãy thử lại.");
      } finally {
        if (!cancelled) setExporting(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [exporting]);

  const handleIcs = () => {
    if (!week1) return;
    writeStorage(WEEK1_KEY, week1);
    try {
      saveAs(
        new Blob([buildScheduleIcs(allCourses, week1)], {
          type: "text/calendar;charset=utf-8",
        }),
        "thoi-khoa-bieu-dut.ics",
      );
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không tạo được file lịch.");
    }
  };

  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={exporting}
        onClick={() => {
          setError(null);
          setExporting(true);
        }}
      >
        <ImageIcon className="size-3.5" />
        {exporting ? "Đang tạo…" : "Lưu ảnh"}
      </Button>

      <Dialog>
        <DialogTrigger asChild>
          <Button type="button" variant="outline" size="sm">
            <CalendarPlus className="size-3.5" />
            Thêm vào lịch
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xuất file .ics</DialogTitle>
            <DialogDescription>
              Nhập file vào Google Calendar hoặc Apple Calendar. Dữ liệu ĐKHP
              chỉ có số tuần, nên cần biết ngày Thứ 2 của tuần học số 1.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <label
              htmlFor="week1-monday"
              className="block text-xs text-muted-foreground"
            >
              Ngày Thứ 2 của Tuần 1
            </label>
            <Input
              id="week1-monday"
              type="date"
              value={week1}
              onChange={(e) => setWeek1(e.target.value)}
            />
            {week1 && !isMonday(parseISO(week1)) && (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                Ngày này không phải Thứ 2, lịch sẽ bị lệch.
              </p>
            )}
            <Button type="button" disabled={!week1} onClick={handleIcs}>
              Tải file .ics
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {error && <span className="text-xs text-destructive">{error}</span>}

      {exporting && (
        // Wrapper đẩy ra ngoài màn hình; node được chụp phải nằm trong wrapper
        // (không có offset), nếu không html-to-image sao chép cả `left: -9999px`.
        <div aria-hidden className="fixed top-0 -left-[9999px]">
          <div
            ref={exportRef}
            className="w-[1100px] bg-background p-4 [&>div]:block!"
          >
            <ScheduleGrid courses={visibleCourses} conflicts={conflicts} />
          </div>
        </div>
      )}
    </div>
  );
}
