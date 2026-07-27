import Link from "next/link";
import { Calendar, Wrench } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/shared/ui/card";

/** Danh sách công cụ hiện có */
const TOOLS = [
  {
    title: "Thời Khóa Biểu",
    description:
      "Chuyển đổi dữ liệu đăng ký học phần thành thời khóa biểu trực quan (dạng lưới & danh sách).",
    href: "/schedule-parser",
    icon: Calendar,
    color: "text-blue-600 bg-blue-50",
  },
] as const;

export default function HomePage() {
  return (
    <div className="min-h-screen bg-linear-to-b from-slate-50 to-slate-100">
      <div className="max-w-4xl mx-auto px-4 py-16 space-y-12">
        {/* Hero */}
        <header className="text-center space-y-4">
          <div className="inline-flex items-center justify-center size-16 rounded-2xl bg-blue-100 text-blue-600 mx-auto">
            <Wrench className="size-8" />
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-slate-900">
            Easy DUT
          </h1>
          <p className="text-lg text-slate-500 max-w-lg mx-auto">
            Bộ công cụ tiện ích dành cho sinh viên trường Đại học Bách khoa Đà
            Nẵng
          </p>
        </header>

        {/* Grid tools */}
        <div className="grid gap-6 md:grid-cols-2">
          {TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.href}
                href={tool.href}
                className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-2xl"
              >
                <Card hover className="h-full">
                  <CardHeader>
                    <div
                      className={`inline-flex items-center justify-center size-12 rounded-xl ${tool.color} mb-3 group-hover:scale-110 transition-transform`}
                    >
                      <Icon className="size-6" />
                    </div>
                    <h2 className="text-xl font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                      {tool.title}
                    </h2>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-slate-500 leading-relaxed">
                      {tool.description}
                    </p>
                    <div className="mt-4 flex items-center text-sm font-medium text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity">
                      Mở công cụ →
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>

        {/* Footer hint */}
        <p className="text-center text-xs text-slate-400">
          Chọn một công cụ ở trên để bắt đầu. Các công cụ mới sẽ được bổ sung
          sau.
        </p>
        <p className="text-center text-sm text-slate-500">
          Xây dựng và phát triển bởi Trần Đức Long - 23T_Nhat1.
        </p>
      </div>
    </div>
  );
}
