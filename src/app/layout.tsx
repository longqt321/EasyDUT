import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Easy DUT - Công cụ tiện ích",
  description:
    "Bộ công cụ tiện ích dành cho sinh viên Đại học Duy Tân: chuyển đổi thời khóa biểu, và nhiều tiện ích khác.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* Global header navigation */}
        <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 h-12 flex items-center gap-3 text-sm">
            <Link
              href="/"
              className="flex items-center gap-1.5 text-slate-500 hover:text-slate-800 transition-colors font-medium"
            >
              <ArrowLeft className="size-4" />
              Easy DUT
            </Link>
          </div>
        </header>

        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
