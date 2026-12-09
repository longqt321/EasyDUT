# Easy DUT

[![Live demo](https://img.shields.io/badge/demo-easy--dut.vercel.app-black?logo=vercel)](https://easy-dut.vercel.app)
![Next.js](https://img.shields.io/badge/Next.js_16-000?logo=nextdotjs)
![License: MIT](https://img.shields.io/badge/license-MIT-green)

> Open-source toolkit for DUT students: timetable parser with clash detection and a GPA calculator with target forecasting. Runs 100% in the browser, no login, no server.

Bộ công cụ tiện ích mã nguồn mở dành cho sinh viên **Trường Đại học Bách khoa — Đại học Đà Nẵng (DUT)**.  
100% xử lý trực tiếp tại trình duyệt (Static Export + `localStorage`), không cần đăng nhập và không gửi dữ liệu ra máy chủ.

## Tính năng hiện có

1. **Thời Khóa Biểu Tự Động (`/schedule-parser`)**
   - Dán trực tiếp bảng kết quả ĐKHP từ `dk.dut.udn.vn` (có hoặc không có tiêu đề, hỗ trợ tên môn nhiều dòng, Chủ nhật, tiết tối 11–12, phòng có khoảng trắng).
   - Phát hiện **trùng lịch học** theo thứ, tiết và giao nhau về tuần học; hiển thị song song không bao giờ ẩn môn.
   - Lọc TKB theo từng **Tuần học** và hiển thị **khung giờ chuẩn DUT**.
   - Giao diện tối ưu riêng cho **Desktop** (CSS Grid) và **Mobile** (Day Agenda theo từng thứ).
2. **Tính Điểm GPA & Dự Báo Mục Tiêu (`/gpa-calculator`)**
   - Quy đổi chuẩn thang điểm **10 ↔ 4 & điểm chữ** theo quy chế ĐH Đà Nẵng.
   - Hỗ trợ cả **nhập tay** lẫn **dán nhanh bảng điểm từ `sv.dut.udn.vn`** (tự gộp môn học cải thiện lấy điểm cao nhất, tự loại trừ GDTC/GDQP khỏi GPA).
   - **Dự báo điểm mục tiêu**: tính GPA trung bình cần đạt cho số tín chỉ còn lại để chạm bằng Khá / Giỏi / Xuất sắc.
3. **Sao lưu & Giao diện**
   - **Xuất / Nhập file JSON** sao lưu toàn bộ dữ liệu Easy DUT.
   - Hỗ trợ **Light / Dark mode** theo hệ thống hoặc chuyển thủ công.

## Công nghệ sử dụng

- **Next.js 16** (`output: "export"`), **React 19**, **TypeScript 5**
- **Tailwind CSS v4** + **Radix UI / shadcn/ui** + **next-themes**
- **PapaParse** cho phân tích dữ liệu TSV
- **PDF.js (`pdfjs-dist`)** & **VieSVTR v7 ONNX (`onnxruntime-web` WASM)** cho đọc Ảnh/PDF tiếng Việt 100% offline tại trình duyệt (cắt từng ô bảng + cache mô hình bằng Browser Cache API)
- **Vitest** cho kiểm thử đơn vị (unit tests)

## Cài đặt & Phát triển

```bash
npm install
npm run dev       # Chạy server phát triển tại http://localhost:3000
npm run test      # Chạy unit tests bằng Vitest
npm run check     # Kiểm tra toàn diện: typecheck + lint + test + build
```

## Tác giả

Xây dựng và phát triển bởi **Trần Đức Long — 23T_Nhat1**.

## Giấy phép

[MIT](./LICENSE)
