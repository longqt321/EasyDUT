"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  GraduationCap,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  STORAGE_CHANGE_EVENT,
  STORAGE_KEYS,
  readStorage,
} from "@/lib/shared/storage";

interface ScheduleSnapshot {
  courses: { credits: number }[];
}

interface GpaSnapshot {
  subjects: { credits: number; score10: number | null; included: boolean }[];
}

interface DashboardStats {
  courseCount: number;
  scheduleCredits: number;
  gpaSubjectCount: number;
}

function loadStats(): DashboardStats {
  const schedule = readStorage<ScheduleSnapshot | null>(
    STORAGE_KEYS.schedule,
    null,
  );
  const gpa = readStorage<GpaSnapshot | null>(STORAGE_KEYS.gpa, null);

  const courses = Array.isArray(schedule?.courses) ? schedule.courses : [];
  const subjects = Array.isArray(gpa?.subjects) ? gpa.subjects : [];

  return {
    courseCount: courses.length,
    scheduleCredits: courses.reduce((sum, c) => sum + (c.credits || 0), 0),
    gpaSubjectCount: subjects.length,
  };
}

export function BentoDashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    courseCount: 0,
    scheduleCredits: 0,
    gpaSubjectCount: 0,
  });

  useEffect(() => {
    const sync = () => setStats(loadStats());
    sync();
    window.addEventListener(STORAGE_CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(STORAGE_CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:py-12 space-y-6">
      {/* Top Bento Row: Hero + Live Snapshot */}
      <div className="grid gap-4 md:grid-cols-12">
        <Card className="md:col-span-8 relative overflow-hidden border-primary/20 bg-linear-to-br from-primary/10 via-card to-card">
          <CardHeader className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default" className="gap-1">
                <Sparkles className="size-3" />
                Easy DUT v2
              </Badge>
              <Badge variant="secondary" className="gap-1">
                <ShieldCheck className="size-3" />
                100% xử lý tại trình duyệt
              </Badge>
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-foreground">
              Bộ công cụ tiện ích cho sinh viên Bách Khoa Đà Nẵng
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground max-w-2xl leading-relaxed">
              Biến bảng đăng ký học phần thành thời khóa biểu trực quan theo
              tuần, phát hiện trùng tiết ngay lập tức, và tính toán GPA chuẩn
              DUT cùng lộ trình đạt mục tiêu học lực.
            </p>
          </CardHeader>
        </Card>

        <Card className="md:col-span-4 flex flex-col justify-between">
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              Dữ liệu đang lưu trên máy
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-muted/70 p-3.5">
              <p className="text-xs text-muted-foreground">Môn trong TKB</p>
              <p className="mt-1 text-2xl font-bold text-foreground">
                {stats.courseCount}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {stats.scheduleCredits} tín chỉ
              </p>
            </div>
            <div className="rounded-xl bg-muted/70 p-3.5">
              <p className="text-xs text-muted-foreground">Môn trong GPA</p>
              <p className="mt-1 text-2xl font-bold text-foreground">
                {stats.gpaSubjectCount}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Đã lưu cục bộ
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Tool Bento Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        <Link
          href="/schedule-parser"
          className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl"
        >
          <Card className="h-full transition-all duration-200 hover:border-primary/40 hover:shadow-md">
            <CardHeader className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="inline-flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary group-hover:scale-105 transition-transform">
                  <Calendar className="size-6" />
                </div>
                <Badge variant="default">Nâng cấp v2</Badge>
              </div>
              <CardTitle className="text-xl group-hover:text-primary transition-colors">
                Thời Khóa Biểu Tự Động
              </CardTitle>
              <CardDescription className="leading-relaxed">
                Dán trực tiếp dữ liệu từ cổng ĐKHP để tạo lịch học dạng lưới &amp;
                danh sách. Hỗ trợ lọc theo tuần học, khung giờ chuẩn DUT, phát
                hiện trùng lịch và giao diện tối ưu cho điện thoại.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="secondary">Phát hiện trùng tiết</Badge>
                <Badge variant="secondary">Lọc theo tuần</Badge>
                <Badge variant="secondary">Mobile Agenda</Badge>
              </div>
              <div className="flex items-center gap-1.5 text-sm font-semibold text-primary">
                Mở Thời Khóa Biểu
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link
          href="/gpa-calculator"
          className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl"
        >
          <Card className="h-full transition-all duration-200 hover:border-primary/40 hover:shadow-md">
            <CardHeader className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="inline-flex size-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 group-hover:scale-105 transition-transform">
                  <GraduationCap className="size-6" />
                </div>
                <Badge variant="success">Mới</Badge>
              </div>
              <CardTitle className="text-xl group-hover:text-primary transition-colors">
                Tính Điểm GPA &amp; Dự Báo Mục Tiêu
              </CardTitle>
              <CardDescription className="leading-relaxed">
                Quy đổi chuẩn thang điểm 10 ↔ 4 &amp; điểm chữ của ĐH Bách khoa Đà
                Nẵng. Nhập tay hoặc dán nhanh bảng điểm từ sv.dut.udn.vn, tự xử
                lý học cải thiện và tính GPA cần đạt để chạm bằng Giỏi / Xuất sắc.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="secondary">Thang điểm DUT</Badge>
                <Badge variant="secondary">Dán bảng điểm SV</Badge>
                <Badge variant="secondary">Dự báo mục tiêu</Badge>
              </div>
              <div className="flex items-center gap-1.5 text-sm font-semibold text-primary">
                Mở Công cụ Tính GPA
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Footer */}
      <footer className="pt-4 text-center text-xs text-muted-foreground space-y-1">
        <p>
          Dữ liệu được lưu tự động trên trình duyệt. Dùng nút{" "}
          <strong className="text-foreground">Sao lưu</strong> trên thanh tiêu đề
          để xuất/nhập JSON bất cứ lúc nào.
        </p>
        <p>Xây dựng và phát triển bởi Trần Đức Long — 23T_Nhat1.</p>
      </footer>
    </div>
  );
}
