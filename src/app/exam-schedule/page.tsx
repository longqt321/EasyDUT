"use client";

import { useEffect, useState } from "react";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { vi } from "date-fns/locale";
import { saveAs } from "file-saver";
import { CalendarPlus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DocumentImportZone } from "@/components/shared/document-import-zone";
import { buildIcs } from "@/lib/shared/ics";
import {
  STORAGE_CHANGE_EVENT,
  STORAGE_KEYS,
  readStorage,
  writeStorage,
} from "@/lib/shared/storage";
import {
  examsToEvents,
  parseExamText,
  sortExams,
  storedExamsSchema,
  type Exam,
} from "@/lib/tools/exam-schedule/exams";

const EMPTY = { name: "", date: "", start: "07:00", end: "09:00", room: "" };

function countdown(days: number): string {
  if (days < 0) return "Đã thi";
  if (days === 0) return "Hôm nay";
  if (days === 1) return "Ngày mai";
  return `Còn ${days} ngày`;
}

export default function ExamSchedulePage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [today, setToday] = useState("");
  const [pasted, setPasted] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const hydrate = () => {
      const saved = storedExamsSchema.safeParse(
        readStorage<unknown>(STORAGE_KEYS.exams, null),
      );
      setExams(saved.success ? saved.data.exams : []);
      setToday(format(new Date(), "yyyy-MM-dd"));
    };
    hydrate();
    window.addEventListener(STORAGE_CHANGE_EVENT, hydrate);
    return () => window.removeEventListener(STORAGE_CHANGE_EVENT, hydrate);
  }, []);

  const save = (next: Exam[]) =>
    writeStorage(STORAGE_KEYS.exams, { exams: next });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    save([...exams, { ...form, name: form.name.trim(), id: crypto.randomUUID() }]);
    setForm({ ...EMPTY });
  };

  const importText = (text: string) => {
    const { exams: parsed, unscheduled } = parseExamText(text);
    const key = (x: Exam) => `${x.name}|${x.date}|${x.start}`;
    const known = new Set(exams.map(key));
    const fresh = parsed.filter((x) => !known.has(key(x)));
    if (fresh.length > 0) save([...exams, ...fresh]);
    setNotice(
      parsed.length === 0
        ? "Không tìm thấy dòng lịch thi nào. Hãy copy cả bảng từ trang Lịch thi."
        : `Đã thêm ${fresh.length} môn${
            parsed.length > fresh.length ? `, bỏ ${parsed.length - fresh.length} môn trùng` : ""
          }${unscheduled ? `; ${unscheduled} môn chưa có lịch` : ""}. Giờ kết thúc mặc định 90 phút.`,
    );
    if (fresh.length > 0) setPasted("");
  };

  const handleImport = () => importText(pasted);

  const sorted = sortExams(exams);
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-6 md:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Lịch thi
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Nhập lịch thi từ sv.dut.udn.vn để đếm ngược và đưa vào lịch điện thoại.
          </p>
        </div>
        {exams.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              saveAs(
                new Blob([buildIcs(examsToEvents(exams), "Lịch thi DUT")], {
                  type: "text/calendar;charset=utf-8",
                }),
                "lich-thi-dut.ics",
              )
            }
          >
            <CalendarPlus className="size-3.5" />
            Thêm vào lịch
          </Button>
        )}
      </div>

      <details open={exams.length === 0}>
        <summary className="cursor-pointer text-sm font-medium text-foreground">
          Nhập lịch thi từ ảnh chụp hoặc bảng dán (sv.dut.udn.vn)
        </summary>
        <div className="mt-3 space-y-3">
          <DocumentImportZone
            mode="exam"
            onExtracted={(res) => importText(res.tsv)}
          />
          <Textarea
            rows={4}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder="Copy toàn bộ bảng Lịch thi rồi dán vào đây"
            className="resize-y font-mono text-xs"
            aria-label="Dữ liệu lịch thi"
          />
          <Button type="button" disabled={!pasted.trim()} onClick={handleImport}>
            Nhập lịch thi
          </Button>
          {notice && <p className="text-sm text-muted-foreground">{notice}</p>}
        </div>
      </details>

      <Card>
        <CardContent className="p-4 sm:p-5">
          <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-6">
            <div className="space-y-1 sm:col-span-6">
              <label htmlFor="exam-name" className="text-xs text-muted-foreground">
                Tên học phần
              </label>
              <Input id="exam-name" required value={form.name} onChange={set("name")} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="exam-date" className="text-xs text-muted-foreground">
                Ngày thi
              </label>
              <Input id="exam-date" type="date" required value={form.date} onChange={set("date")} />
            </div>
            <div className="space-y-1 sm:col-span-1">
              <label htmlFor="exam-start" className="text-xs text-muted-foreground">
                Bắt đầu
              </label>
              <Input id="exam-start" type="time" required value={form.start} onChange={set("start")} />
            </div>
            <div className="space-y-1 sm:col-span-1">
              <label htmlFor="exam-end" className="text-xs text-muted-foreground">
                Kết thúc
              </label>
              <Input id="exam-end" type="time" required value={form.end} onChange={set("end")} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="exam-room" className="text-xs text-muted-foreground">
                Phòng
              </label>
              <Input id="exam-room" value={form.room} onChange={set("room")} />
            </div>
            <Button type="submit" className="sm:col-span-6">
              <Plus className="size-4" />
              Thêm môn thi
            </Button>
          </form>
        </CardContent>
      </Card>

      {sorted.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          Chưa có lịch thi.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {sorted.map((e) => {
            const days = today ? differenceInCalendarDays(parseISO(e.date), parseISO(today)) : null;
            return (
              <li key={e.id} className="flex items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">{e.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {format(parseISO(e.date), "EEEE dd/MM", { locale: vi })}
                    {" · "}
                    {e.start}–{e.end}
                    {e.room && ` · ${e.room}`}
                  </p>
                </div>
                {days !== null && (
                  <span
                    className={`shrink-0 text-sm font-medium tabular-nums ${
                      days < 0
                        ? "text-muted-foreground"
                        : days <= 3
                          ? "text-destructive"
                          : "text-foreground"
                    }`}
                  >
                    {countdown(days)}
                  </span>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Xóa ${e.name}`}
                  onClick={() => save(exams.filter((x) => x.id !== e.id))}
                >
                  <Trash2 className="size-4" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
