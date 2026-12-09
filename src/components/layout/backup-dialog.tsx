"use client";

import { useRef, useState } from "react";
import { Download, Upload, Database, CheckCircle2, AlertCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import {
  createBackupPayload,
  restoreBackupPayload,
} from "@/lib/shared/storage";

export function BackupDialog() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const handleExport = () => {
    const payload = createBackupPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `easydut-backup-${dateStamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus({
      type: "success",
      message: "Đã tải xuống file sao lưu dữ liệu Easy DUT.",
    });
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const result = restoreBackupPayload(text);
    if (result.ok) {
      setStatus({
        type: "success",
        message: `Đã khôi phục thành công: ${result.restored.join(", ")}.`,
      });
    } else {
      setStatus({
        type: "error",
        message: result.error ?? "Khôi phục thất bại.",
      });
    }
    e.target.value = "";
  };

  return (
    <Dialog onOpenChange={() => setStatus(null)}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          title="Sao lưu / Khôi phục dữ liệu JSON"
        >
          <Database className="size-3.5" />
          <span className="hidden sm:inline">Sao lưu</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sao lưu &amp; Khôi phục dữ liệu</DialogTitle>
          <DialogDescription>
            Mọi dữ liệu TKB và bảng điểm GPA chỉ lưu trên trình duyệt của bạn.
            Xuất file JSON để chuyển sang thiết bị khác hoặc dự phòng.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2 pt-2">
          <Button onClick={handleExport} className="w-full">
            <Download className="size-4" />
            Xuất file JSON
          </Button>
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            className="w-full"
          >
            <Upload className="size-4" />
            Nhập file JSON
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleImport}
          />
        </div>

        {status && (
          <Alert variant={status.type === "success" ? "success" : "destructive"}>
            {status.type === "success" ? (
              <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
            )}
            <span>{status.message}</span>
          </Alert>
        )}
      </DialogContent>
    </Dialog>
  );
}
