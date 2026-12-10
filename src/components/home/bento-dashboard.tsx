"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calendar, ClipboardList, GraduationCap } from "lucide-react";
import {
  STORAGE_CHANGE_EVENT,
  STORAGE_KEYS,
  readStorage,
} from "@/lib/shared/storage";

interface Counts {
  courses: number;
  subjects: number;
  exams: number;
}

function loadCounts(): Counts {
  const len = (key: string, field: string) => {
    const v = readStorage<Record<string, unknown> | unknown[] | null>(key, null);
    const list = Array.isArray(v) ? v : (v as Record<string, unknown> | null)?.[field];
    return Array.isArray(list) ? list.length : 0;
  };
  return {
    courses: len(STORAGE_KEYS.schedule, "courses"),
    subjects: len(STORAGE_KEYS.gpa, "subjects"),
    exams: len(STORAGE_KEYS.exams, "exams"),
  };
}

const TOOLS = [
  {
    href: "/schedule-parser",
    icon: Calendar,
    title: "Thời khóa biểu",
    desc: "Dán bảng ĐKHP, xem lịch theo tuần, phát hiện trùng tiết.",
    stat: (c: Counts) => (c.courses ? `${c.courses} môn đã lưu` : "Chưa có dữ liệu"),
  },
  {
    href: "/exam-schedule",
    icon: ClipboardList,
    title: "Lịch thi",
    desc: "Ghi lịch thi, đếm ngược, thêm vào Google/Apple Calendar.",
    stat: (c: Counts) => (c.exams ? `${c.exams} môn thi` : "Chưa có dữ liệu"),
  },
  {
    href: "/gpa-calculator",
    icon: GraduationCap,
    title: "Tính GPA",
    desc: "Quy đổi thang điểm DUT, dự báo điểm cần đạt cho mục tiêu.",
    stat: (c: Counts) => (c.subjects ? `${c.subjects} môn đã lưu` : "Chưa có dữ liệu"),
  },
] as const;

export function BentoDashboard() {
  const [counts, setCounts] = useState<Counts>({ courses: 0, subjects: 0, exams: 0 });

  useEffect(() => {
    const sync = () => setCounts(loadCounts());
    sync();
    window.addEventListener(STORAGE_CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(STORAGE_CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8 md:py-12">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Easy DUT
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Công cụ cho sinh viên Bách khoa Đà Nẵng. Dữ liệu chỉ lưu trên máy bạn.
        </p>
      </div>

      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {TOOLS.map(({ href, icon: Icon, title, desc, stat }) => (
          <li key={href}>
            <Link
              href={href}
              className="group flex items-center gap-4 p-4 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Icon className="size-5 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-foreground">{title}</p>
                <p className="text-sm text-muted-foreground">{desc}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{stat(counts)}</p>
              </div>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        ))}
      </ul>

      <p className="text-center text-xs text-muted-foreground">
        Trần Đức Long — 23T_Nhat1
      </p>
    </div>
  );
}
