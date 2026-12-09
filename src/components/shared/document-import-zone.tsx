"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileImage,
  FileText,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import {
  extractDocumentToTsv,
  type DocumentExtractResult,
  type DocumentMode,
  type OcrProgress,
} from "@/lib/shared/document-ocr";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/shared/cn";

interface DocumentImportZoneProps {
  mode: DocumentMode;
  onExtracted: (result: DocumentExtractResult) => void;
  listenGlobalPaste?: boolean;
  /** Cho phép chọn/kéo thả nhiều ảnh cùng lúc và Ctrl+V nối tiếp từng ảnh */
  multiple?: boolean;
  compact?: boolean;
  className?: string;
}

interface ScannedBatchItem {
  id: string;
  name: string;
  sourceType: DocumentExtractResult["sourceType"];
  confidence: number;
  lineCount: number;
}

const ACCEPTED_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
];

function isSupportedFile(file: File | Blob): boolean {
  const mime = file.type.toLowerCase();
  const name = "name" in file ? file.name.toLowerCase() : "";
  return (
    ACCEPTED_TYPES.includes(mime) ||
    mime.startsWith("image/") ||
    name.endsWith(".pdf")
  );
}

export function DocumentImportZone({
  mode,
  onExtracted,
  listenGlobalPaste = true,
  multiple = false,
  compact = false,
  className,
}: DocumentImportZoneProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState<OcrProgress | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<DocumentExtractResult | null>(
    null,
  );
  const [history, setHistory] = useState<ScannedBatchItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const processFiles = useCallback(
    async (files: (File | Blob)[], customLabel?: string) => {
      const validFiles = files.filter(isSupportedFile);
      if (validFiles.length === 0) {
        setError(
          "Định dạng chưa hỗ trợ. Vui lòng chọn ảnh (PNG, JPG, WebP) hoặc file PDF.",
        );
        return;
      }

      setError(null);
      setProcessing(true);

      const batch = multiple ? validFiles : [validFiles[0]];

      for (let i = 0; i < batch.length; i++) {
        const file = batch[i];
        const displayName =
          customLabel ??
          ("name" in file && file.name
            ? file.name
            : `Ảnh dán #${history.length + i + 1}`);
        setFileName(displayName);

        if (file.type.startsWith("image/")) {
          const nextUrl = URL.createObjectURL(file);
          setPreviewUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return nextUrl;
          });
        } else {
          setPreviewUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return null;
          });
        }

        const prefix =
          batch.length > 1 ? `[Ảnh ${i + 1}/${batch.length}] ` : "";
        setProgress({
          stage: `${prefix}Đang chuẩn bị tài liệu...`,
          percent: 5,
        });

        try {
          const result = await extractDocumentToTsv(file, mode, (p) => {
            setProgress({ stage: `${prefix}${p.stage}`, percent: p.percent });
          });
          setLastResult(result);
          const lineCount = result.tsv
            .split("\n")
            .filter((l) => l.trim().length > 0).length;
          if (multiple) {
            setHistory((prev) => [
              ...prev,
              {
                id: `${Date.now()}-${i}`,
                name: displayName,
                sourceType: result.sourceType,
                confidence: result.confidence,
                lineCount,
              },
            ]);
          }
          onExtracted(result);
        } catch (err) {
          const msg =
            err instanceof Error
              ? err.message
              : "Không thể đọc nội dung từ file này.";
          setError(`Lỗi khi trích xuất ${displayName}: ${msg}`);
        }
      }

      setProcessing(false);
    },
    [history.length, mode, multiple, onExtracted],
  );

  // Lắng nghe Ctrl+V ảnh toàn trang (hỗ trợ dán nối tiếp từng ảnh khi multiple=true)
  useEffect(() => {
    if (!listenGlobalPaste) return;

    const onPaste = (e: ClipboardEvent) => {
      if (processing) return;
      const items = e.clipboardData?.items;
      if (!items) return;

      const pastedImages: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) pastedImages.push(blob);
        }
      }

      if (pastedImages.length > 0) {
        e.preventDefault();
        void processFiles(
          pastedImages,
          pastedImages.length === 1 ? "Ảnh dán từ Ctrl+V" : undefined,
        );
      }
    };

    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [listenGlobalPaste, processFiles, processing]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (processing) return;
    const dropped = Array.from(e.dataTransfer.files ?? []);
    if (dropped.length > 0) {
      void processFiles(dropped);
    }
  };

  const handleReset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setFileName(null);
    setLastResult(null);
    setHistory([]);
    setError(null);
    setProgress(null);
  };

  return (
    <div className={cn("space-y-2.5", className)}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!processing) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "relative rounded-xl border-2 border-dashed transition-colors",
          compact ? "p-3" : "p-4",
          dragging
            ? "border-primary bg-primary/5"
            : "border-border bg-muted/30 hover:border-primary/40",
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple={multiple}
          accept="image/png,image/jpeg,image/webp,application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            const selected = Array.from(e.target.files ?? []);
            if (selected.length > 0) void processFiles(selected);
            e.target.value = "";
          }}
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              {processing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <FileImage className="size-4" />
              )}
            </div>
            <div className="space-y-0.5 text-xs">
              <p className="font-semibold text-foreground">
                {multiple
                  ? "Quét nhiều Ảnh chụp bảng điểm hoặc PDF (tự khử trùng lặp)"
                  : "Quét nhanh từ Ảnh chụp màn hình hoặc PDF (100% Offline)"}
              </p>
              <p className="text-muted-foreground">
                {multiple ? (
                  <>
                    Chọn cùng lúc nhiều ảnh hoặc nhấn{" "}
                    <kbd className="rounded border px-1 py-0.5 font-mono text-[10px]">
                      Ctrl+V
                    </kbd>{" "}
                    liên tiếp từng phần bảng điểm — hệ thống tự gộp &amp; loại
                    dòng chụp chồng lấn.
                  </>
                ) : (
                  <>
                    Nhấn{" "}
                    <kbd className="rounded border px-1 py-0.5 font-mono text-[10px]">
                      Ctrl+V
                    </kbd>{" "}
                    để dán ảnh trực tiếp, kéo thả hoặc chọn file PNG / JPG /
                    PDF.
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={processing}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="size-3.5" />
              {multiple ? "Chọn nhiều Ảnh / PDF" : "Chọn Ảnh / PDF"}
            </Button>
            {(lastResult || error || history.length > 0) && !processing && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={handleReset}
                aria-label="Đóng xem trước"
              >
                <X className="size-3.5" />
              </Button>
            )}
          </div>
        </div>

        {/* Thanh tiến trình OCR/PDF */}
        {processing && progress && (
          <div className="mt-3 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>{progress.stage}</span>
              <span className="font-mono font-semibold tabular-nums">
                {progress.percent}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-200"
                style={{ width: `${Math.max(5, progress.percent)}%` }}
              />
            </div>
          </div>
        )}

        {/* Kết quả gần nhất */}
        {lastResult && !processing && (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-2.5 text-xs">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt={fileName ?? "Ảnh đã quét"}
                className="h-12 w-20 rounded-md border border-border object-cover shrink-0"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-md bg-muted text-primary shrink-0">
                <FileText className="size-5" />
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="font-medium text-foreground truncate">
                  {fileName}
                </span>
                <Badge
                  variant={
                    lastResult.sourceType === "pdf-text"
                      ? "success"
                      : lastResult.confidence >= 80
                        ? "default"
                        : "warning"
                  }
                >
                  {lastResult.sourceType === "pdf-text"
                    ? `PDF Text · ${lastResult.pageCount} trang (100%)`
                    : `${lastResult.sourceType === "pdf-ocr" ? "PDF Scan" : "OCR Ảnh"} · ~${lastResult.confidence}%`}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {multiple
                  ? "Bạn có thể tiếp tục Ctrl+V thêm ảnh phần tiếp theo — hệ thống sẽ tự nối và khử trùng lặp."
                  : "Đã đổ dữ liệu vào ô văn bản bên dưới — bạn có thể chỉnh nhanh nếu cần."}
              </p>
            </div>
          </div>
        )}

        {/* Lịch sử các ảnh đã quét trong phiên (chế độ multiple) */}
        {multiple && history.length > 0 && !processing && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {history.map((item, idx) => (
              <Badge key={item.id} variant="secondary" className="text-[11px]">
                #{idx + 1} {item.name} ({item.lineCount} dòng)
              </Badge>
            ))}
          </div>
        )}
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="size-4 shrink-0 mt-0.5" />
          <span className="text-xs">{error}</span>
        </Alert>
      )}

      {lastResult && lastResult.lowConfidenceLines.length > 0 && !processing && (
        <Alert variant="warning">
          <AlertTriangle className="size-4 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs">
            <p className="font-semibold">
              Có {lastResult.lowConfidenceLines.length} dòng có độ tin cậy OCR
              thấp (&lt;75%), bạn nên rà lại nhanh trong ô dữ liệu:
            </p>
            <ul className="list-disc pl-4 space-y-0.5">
              {lastResult.lowConfidenceLines.slice(0, 4).map((line) => (
                <li key={line.lineNumber} className="truncate">
                  Dòng {line.lineNumber} (~{line.confidence}%):{" "}
                  <span className="font-mono">{line.text.slice(0, 80)}</span>
                </li>
              ))}
            </ul>
          </div>
        </Alert>
      )}
    </div>
  );
}
