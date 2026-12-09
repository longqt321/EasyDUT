"use client";

import { useState } from "react";
import { ClipboardPaste, Sparkles } from "lucide-react";
import {
  COPY_GRADES_SCRIPT,
  GPA_SAMPLE_DATA,
  parseGradesText,
} from "@/lib/tools/gpa-calculator/parser";
import type { ParseGradesResult } from "@/lib/tools/gpa-calculator/types";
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
  onImport: (result: ParseGradesResult, mode: "replace" | "append") => void;
}

export function PasteGradesDialog({ onImport }: PasteGradesDialogProps) {
  const [open, setOpen] = useState(false);
  const [raw, setRaw] = useState("");

  const handleApply = (mode: "replace" | "append") => {
    const result = parseGradesText(raw);
    onImport(result, mode);
    if (result.subjects.length > 0 || result.inProgress.length > 0) {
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
          <DialogTitle>Dán hoặc quét nhiều ảnh bảng điểm sv.dut.udn.vn</DialogTitle>
          <DialogDescription>
            Hỗ trợ copy bảng điểm 18 cột từ sv.dut.udn.vn, chọn nhiều ảnh chụp
            màn hình hoặc dán nối tiếp bằng Ctrl+V (tự khử trùng lặp giữa các
            ảnh và giữ lại môn kỳ hiện tại cho chế độ Giả lập).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <DocumentImportZone
            mode="grades"
            compact
            multiple
            listenGlobalPaste={open}
            onExtracted={(res) =>
              setRaw((prev) => (prev.trim() ? `${prev}\n${res.tsv}` : res.tsv))
            }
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
              Gộp thêm (khử trùng lặp)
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
