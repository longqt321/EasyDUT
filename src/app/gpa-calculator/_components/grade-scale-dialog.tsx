"use client";

import { BookOpen } from "lucide-react";
import { DUT_GRADE_SCALE } from "@/lib/tools/gpa-calculator/engine";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function GradeScaleDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <BookOpen className="size-3.5" />
          Thang điểm DUT
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Thang quy đổi điểm chuẩn DUT</DialogTitle>
          <DialogDescription>
            Áp dụng theo quy chế đào tạo tín chỉ Đại học Đà Nẵng — Đại học Bách
            khoa.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-xl border border-border overflow-hidden">
          <table className="w-full text-xs text-left">
            <thead className="bg-muted/70 text-muted-foreground font-semibold">
              <tr>
                <th className="p-2.5">Điểm thang 10</th>
                <th className="p-2.5 text-center">Điểm chữ</th>
                <th className="p-2.5 text-right">Điểm thang 4</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {DUT_GRADE_SCALE.map((row) => (
                <tr key={row.letter}>
                  <td className="p-2.5 tabular-nums">
                    {row.min10.toFixed(1)} –{" "}
                    {row.letter === "A+" ? "10.0" : row.max10.toFixed(1)}
                  </td>
                  <td className="p-2.5 text-center font-bold text-primary">
                    {row.letter}
                  </td>
                  <td className="p-2.5 text-right font-semibold tabular-nums">
                    {row.score4.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground space-y-1">
          <p className="font-semibold text-foreground">Xếp loại học lực:</p>
          <p>
            Xuất sắc: ≥ 3.60 · Giỏi: 3.20–3.59 · Khá: 2.50–3.19 · Trung bình:
            2.00–2.49
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
