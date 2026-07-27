"use client";

import { useState, useCallback } from "react";
import { Calendar, FileText, HelpCircle, Trash2, Zap } from "lucide-react";
import * as Tabs from "@radix-ui/react-tabs";
import * as Tooltip from "@radix-ui/react-tooltip";
import { Card, CardContent } from "@/components/shared/ui/card";
import { Badge } from "@/components/shared/ui/badge";
import { parseScheduleText } from "@/lib/tools/schedule-parser/parser";
import { SCHEDULE_INPUT_PLACEHOLDER } from "@/lib/tools/schedule-parser/constants";
import type { Course } from "@/lib/tools/schedule-parser/types";
import { ScheduleGrid } from "./_components/schedule-grid";
import { ScheduleTable } from "./_components/schedule-table";
import { CopyButton } from "@/components/shared/ui/copy-button";

export default function ScheduleParserPage() {
  const SCRIPT_CODE = `copy(Array.from(document.querySelector('table').querySelectorAll('tbody tr, thead tr')).map(row => Array.from(row.querySelectorAll('th, td')).map(cell => cell.innerText.replace(/\\n+/g, ' ').trim()).join('\\t')).join('\\n')); console.log("✅ Đã sao chép bảng đăng ký học phần!");`;
  const [rawText, setRawText] = useState("");
  const [courses, setCourses] = useState<Course[]>([]);

  const handleParse = useCallback(() => {
    const parsed = parseScheduleText(rawText);
    setCourses(parsed);
  }, [rawText]);

  const handleClear = useCallback(() => {
    setRawText("");
    setCourses([]);
  }, []);

  const totalCredits = courses.reduce((sum, c) => sum + c.credits, 0);

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 font-sans text-slate-800">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <Card>
          <CardContent className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <Calendar className="size-6 text-blue-600" />
                Trình Parse &amp; Thời Khóa Biểu Tự Động
              </h1>
              <p className="text-slate-500 text-sm mt-1">
                Dán thông tin đăng ký lớp học phần để chuyển thành thời khóa
                biểu trực quan.
              </p>
            </div>
            <div className="flex gap-3">
              <div className="bg-blue-50 border border-blue-200 px-4 py-2 rounded-xl text-center">
                <span className="block text-xs font-semibold text-blue-600 uppercase">
                  Tổng số môn
                </span>
                <span className="text-lg font-bold text-blue-900">
                  {courses.length}
                </span>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 px-4 py-2 rounded-xl text-center">
                <span className="block text-xs font-semibold text-emerald-600 uppercase">
                  Tổng tín chỉ
                </span>
                <span className="text-lg font-bold text-emerald-900">
                  {totalCredits}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Input area */}
        <Card>
          <CardContent className="space-y-4">
            <Tooltip.Provider delayDuration={200}>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <FileText className="size-4" />
                  Dán dữ liệu thô vào đây:
                </label>
                <Tooltip.Root>
                  <Tooltip.Trigger asChild>
                    <button
                      type="button"
                      className="text-slate-400 hover:text-slate-600 transition"
                      aria-label="Hướng dẫn định dạng dữ liệu"
                    >
                      <HelpCircle className="size-4" />
                    </button>
                  </Tooltip.Trigger>
                  <Tooltip.Portal>
                    <Tooltip.Content
                      sideOffset={6}
                      className="max-w-sm rounded-lg bg-slate-900 text-white text-xs px-3 py-2 shadow-lg leading-relaxed whitespace-pre-line"
                    >
                      Mở trang Đăng ký học phần (ĐKHP), bôi đen toàn bộ bảng kết
                      quả đăng ký (kể cả dòng tiêu đề) rồi copy-paste nguyên văn
                      vào ô bên dưới. Không cần chỉnh sửa gì thêm. Nếu không thể
                      chạy hãy copy đoạn mã này vào Console của trình duyệt (F12
                      → Console) và nhấn Enter, sau đó thử lại
                      <code className="block mt-1 p-2 bg-slate-800 text-slate-200 rounded text-[11px] font-mono whitespace-pre overflow-x-auto">
                        {SCRIPT_CODE}
                      </code>
                      <CopyButton content={SCRIPT_CODE} />
                      <span className="block mt-2">
                        Nếu vẫn không được, hãy liên hệ tác giả để được hỗ trợ.
                      </span>
                      <Tooltip.Arrow className="fill-slate-900" />
                    </Tooltip.Content>
                  </Tooltip.Portal>
                </Tooltip.Root>
              </div>
            </Tooltip.Provider>
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={SCHEDULE_INPUT_PLACEHOLDER}
              className="w-full p-3 font-mono text-xs bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none transition resize-y placeholder:text-slate-400"
            />

            <div className="flex flex-wrap gap-3 justify-between items-center">
              <button
                onClick={handleParse}
                className="px-6 py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-95 rounded-xl shadow-md transition flex items-center gap-2"
              >
                <Zap className="size-4" />
                Xử lý &amp; Tạo Thời Khóa Biểu
              </button>

              <button
                onClick={handleClear}
                className="px-4 py-2 text-xs font-medium text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg transition flex items-center gap-1"
              >
                <Trash2 className="size-3" />
                Xóa dữ liệu
              </button>
            </div>
          </CardContent>
        </Card>

        {/* Tabs: Grid view / Table view */}
        <Tabs.Root defaultValue="grid" className="space-y-4">
          <Tabs.List className="flex border-b border-slate-200">
            <Tabs.Trigger
              value="grid"
              className="px-5 py-3 font-medium text-sm border-b-2 transition data-[state=active]:border-blue-600 data-[state=active]:text-blue-600 data-[state=inactive]:border-transparent data-[state=inactive]:text-slate-500 data-[state=inactive]:hover:text-slate-700"
            >
              <span className="flex items-center gap-2">
                <Calendar className="size-4" />
                Lịch Thời Khóa Biểu
              </span>
            </Tabs.Trigger>
            <Tabs.Trigger
              value="table"
              className="px-5 py-3 font-medium text-sm border-b-2 transition data-[state=active]:border-blue-600 data-[state=active]:text-blue-600 data-[state=inactive]:border-transparent data-[state=inactive]:text-slate-500 data-[state=inactive]:hover:text-slate-700"
            >
              <span className="flex items-center gap-2">
                <FileText className="size-4" />
                Danh Sách Môn Học
                <Badge variant="blue">{courses.length}</Badge>
              </span>
            </Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="grid">
            {courses.length > 0 ? (
              <ScheduleGrid courses={courses} />
            ) : (
              <Card>
                <CardContent className="py-12 text-center text-slate-400">
                  <Calendar className="size-12 mx-auto mb-3 opacity-50" />
                  <p>
                    Chưa có dữ liệu. Hãy dán dữ liệu và nhấn &quot;Xử lý&quot;.
                  </p>
                </CardContent>
              </Card>
            )}
          </Tabs.Content>

          <Tabs.Content value="table">
            {courses.length > 0 ? (
              <ScheduleTable courses={courses} />
            ) : (
              <Card>
                <CardContent className="py-12 text-center text-slate-400">
                  <FileText className="size-12 mx-auto mb-3 opacity-50" />
                  <p>
                    Chưa có dữ liệu. Hãy dán dữ liệu và nhấn &quot;Xử lý&quot;.
                  </p>
                </CardContent>
              </Card>
            )}
          </Tabs.Content>
        </Tabs.Root>
      </div>
    </div>
  );
}
