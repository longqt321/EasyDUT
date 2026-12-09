"use client";

import { HelpCircle } from "lucide-react";
import { COPY_TABLE_SCRIPT } from "@/lib/tools/schedule-parser/constants";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function ScheduleHelpDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <HelpCircle className="size-3.5" />
          Hướng dẫn lấy dữ liệu
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Cách copy bảng Đăng ký học phần DUT</DialogTitle>
          <DialogDescription>
            Hỗ trợ cả dán trực tiếp (có hoặc không có dòng tiêu đề) lẫn copy
            bằng script Console.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          <div className="space-y-1.5">
            <h4 className="font-semibold text-foreground">
              Cách 1 — Copy trực tiếp (nhanh nhất)
            </h4>
            <p className="text-muted-foreground leading-relaxed">
              Mở trang Đăng ký học phần tại{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
                dk.dut.udn.vn
              </code>
              , bôi đen toàn bộ bảng kết quả đăng ký rồi{" "}
              <strong className="text-foreground">Ctrl+C → Ctrl+V</strong> vào ô
              dữ liệu. Không cần chỉnh sửa gì thêm.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-semibold text-foreground">
                Cách 2 — Dùng Console Script (nếu copy bị lỗi cột)
              </h4>
              <CopyButton content={COPY_TABLE_SCRIPT} label="Chép script" />
            </div>
            <p className="text-xs text-muted-foreground">
              Nhấn <kbd className="rounded border px-1 py-0.5">F12</kbd> → tab{" "}
              <strong className="text-foreground">Console</strong> → dán đoạn mã
              sau rồi nhấn Enter:
            </p>
            <pre className="rounded-xl bg-slate-950 p-3 text-[11px] font-mono text-slate-200 overflow-x-auto leading-relaxed">
              {COPY_TABLE_SCRIPT}
            </pre>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
