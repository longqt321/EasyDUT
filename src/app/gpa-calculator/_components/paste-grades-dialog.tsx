"use client";

import { useState } from "react";
import { ClipboardPaste, Sparkles } from "lucide-react";
import {
  COPY_GRADES_SCRIPT,
  GPA_SAMPLE_DATA,
  parseGradesText,
} from "@/lib/tools/gpa-calculator/parser";
import type { GpaSubject } from "@/lib/tools/gpa-calculator/types";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Textarea } from "@/components/ui/textarea";
import { DocumentImportZone } from "@/components/shared/document-import-zone";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface PasteGradesDialogProps {
  onImport: (
    subjects: GpaSubject[],
    mode: "replace" | "append",
    meta: { warnings: string[]; mergedRetakes: number; skippedUngraded: number },
  ) => void;
}

export function PasteGradesDialog({ onImport }: PasteGradesDialogProps) {
  const [open, setOpen] = useState(false);
  const [raw, setRaw] = useState("");

  const handleApply = (mode: "replace" | "append") => {
    const result = parseGradesText(raw);
    onImport(result.subjects, mode, {
      warnings: result.warnings,
      mergedRetakes: result.mergedRetakes,
      skippedUngraded: result.skippedUngraded,
    });
    if (result.subjects.length > 0) {
      setOpen(false);
      setRaw("");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="default" size="sm">
          <ClipboardPaste className="size-3.5" />
          Dán bảng điểm SV
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Dán nhanh bảng điểm từ sv.dut.udn.vn</DialogTitle>
          <DialogDescription>
            Hỗ trợ copy trực tiếp bảng điểm từ cổng Sinh viên DUT hoặc bảng
            Excel/Sheets (tự động gộp môn học cải thiện lấy điểm cao nhất và tắt
            tính GPA cho GDTC/GDQP).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <DocumentImportZone
            mode="grades"
            compact
            listenGlobalPaste={open}
            onExtracted={(res) => setRaw(res.tsv)}
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Mẹo: nếu copy trực tiếp bị lệch cột, dùng script Console:
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setRaw(GPA_SAMPLE_DATA)}
              >
                <Sparkles className="size-3.5" />
                Dữ liệu mẫu
              </Button>
              <CopyButton content={COPY_GRADES_SCRIPT} label="Chép script" />
            </div>
          </div>

          <Textarea
            rows={7}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder={GPA_SAMPLE_DATA}
            className="font-mono text-xs resize-y"
          />

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleApply("append")}
              disabled={!raw.trim()}
            >
              Gộp thêm vào bảng hiện tại
            </Button>
            <Button
              type="button"
              onClick={() => handleApply("replace")}
              disabled={!raw.trim()}
            >
              Thay thế toàn bộ bảng
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
