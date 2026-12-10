import type { DocumentMode } from "./types";
import {
  correctVietnameseCourseName,
  correctVietnameseLecturerName,
} from "./spell-correct";

/**
 * Sửa lỗi OCR phổ biến trong mã lớp học phần DUT:
 * VD: "1O24010,2620.23.16" → "1024010.2620.23.16"
 */
function repairDutCourseCode(cell: string): string {
  const candidate = cell.trim();
  // Khớp sơ bộ chuỗi giống mã LHP có 3 dấu chấm/phẩy phân tách
  if (!/^[0-9OoIl]{5,9}[.,][0-9OoIl]{2,4}[.,][0-9OoIl]{2}[.,][0-9OoIlA-Za-z]{2,4}$/.test(candidate)) {
    return cell;
  }
  const parts = candidate.split(/[.,]/);
  if (parts.length !== 4) return cell;
  const fixDigits = (s: string) =>
    s.replace(/[Oo]/g, "0").replace(/[Il]/g, "1");
  return `${fixDigits(parts[0])}.${fixDigits(parts[1])}.${fixDigits(parts[2])}.${parts[3].replace(/[Oo]/g, "0")}`;
}

/**
 * Chuẩn hóa chuỗi Thời khóa biểu sau OCR:
 * - "Thư 2: 1-3,E2.102" → "Thứ 2: 1-3,E2.102"
 * - "Thứ ,, 2: 6-8,E2.301" → "Thứ 2: 6-8,E2.301"
 * - "Thứ , 5: 3-5,H305" → "Thứ 5: 3-5,H305"
 */
function repairScheduleCell(cell: string): string {
  let out = cell.trim();
  // Chuẩn hóa chữ "Thứ" bị mất/nhầm dấu hoặc dính nhiễu phẩy/dấu chấm trước số thứ
  out = out.replace(
    /\bTh[ưuửứữự][\s,._'"`~-]*([2-7])\s*[:;]/gi,
    "Thứ $1:",
  );
  // Chuẩn hóa dấu phân tách giữa tiết và phòng: "1-3.E2.102" hoặc "1-3 E2.102" → "1-3,E2.102"
  out = out.replace(
    /(Thứ\s*[2-7]|Chủ\s*nhật|CN)\s*:\s*(\d+)\s*[-–—]\s*(\d+)\s*[.,;\s]\s*([A-Za-z0-9])/gi,
    "$1: $2-$3,$4",
  );
  return out;
}

/**
 * Chuẩn hóa chuỗi tuần học sau OCR:
 * - "22-25:29-40" → "22-25;29-40"
 * - "22-25:29-40 11271:2026" (khi ô Tuần học bị dính nhẹ ngày Đ.Ký) → "22-25;29-40"
 */
function repairWeeksCell(cell: string): string {
  const trimmed = cell.trim();
  const weeksPrefix = trimmed.match(
    /^(\d{1,2}\s*[-–—]\s*\d{1,2}(?:\s*[:;,]\s*\d{1,2}\s*[-–—]\s*\d{1,2})*)(?:\s+\d+[/:].*)?$/,
  );
  if (weeksPrefix) {
    return weeksPrefix[1].replace(/[–—]/g, "-").replace(/:/g, ";").trim();
  }
  return cell;
}

const OCR_DIGITS = (s: string) => s.replace(/[Oo]/g, "0").replace(/[Il]/g, "1");

/**
 * Chuẩn hóa ô "Lịch thi cuối kỳ" sau OCR:
 * "Ngay: 1O/12/2026, Phong: C1.203, Gio: 7h00, Xuat: 2C1" → chuẩn có dấu, số đúng.
 */
function repairExamCell(cell: string): string {
  return cell
    .replace(/\bNg[^\s:;]{1,3}y\s*[:;]/gi, "Ngày:")
    .replace(/\bPh[^\s:;]{1,3}ng\s*[:;]/gi, "Phòng:")
    .replace(/\bGi[^\s:;]{1,2}\s*[:;]/gi, "Giờ:")
    .replace(/\bXu[^\s:;]{1,3}t\s*[:;]/gi, "Xuất:")
    .replace(
      /(Ngày:\s*)([\dOoIl]{1,2})\s*[/.]\s*([\dOoIl]{1,2})\s*[/.]\s*([\dOoIl]{4})/g,
      (_, p, d, m, y) => `${p}${OCR_DIGITS(d)}/${OCR_DIGITS(m)}/${OCR_DIGITS(y)}`,
    )
    .replace(
      /(Giờ:\s*)([\dOoIl]{1,2})\s*[hH:]\s*([\dOoIl]{2})/g,
      (_, p, h, mi) => `${p}${OCR_DIGITS(h)}h${OCR_DIGITS(mi)}`,
    );
}

/**
 * Hậu xử lý TSV đầu ra từ OCR/PDF theo ngữ cảnh DUT (TKB hoặc Bảng điểm).
 */
export function postProcessDutTsv(tsv: string, mode: DocumentMode): string {
  if (!tsv.trim()) return "";

  return tsv
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => {
      // Bước 1: Chuẩn hóa mức ô (tách ô bị dính mã LHP + tên môn, sửa regex cơ bản)
      const normalizedCells: string[] = [];
      for (const [colIdx, rawCell] of line.split("\t").entries()) {
        let cell = rawCell
          .replace(/^[|¦│\[\]]+\s*/, "")
          .replace(/\s*[|¦│\[\]]+$/, "")
          .trim();
        if (!cell) {
          normalizedCells.push("");
          continue;
        }

        if (colIdx === 0 && /^\d+\.$/.test(cell)) {
          cell = cell.slice(0, -1);
        }

        if (mode === "exam") {
          cell = repairExamCell(repairDutCourseCode(cell));
        } else if (mode === "schedule") {
          const glued = cell.match(
            /^([0-9OoIl]{5,9}[.,][0-9OoIl]{2,4}[.,][0-9OoIl]{2}[.,][0-9OoIl]{2})([^\s\t0-9.].+)$/,
          );
          if (glued) {
            normalizedCells.push(repairDutCourseCode(glued[1]));
            normalizedCells.push(glued[2].trim());
            continue;
          }
          cell = repairDutCourseCode(cell);
          cell = repairScheduleCell(cell);
          cell = repairWeeksCell(cell);
        } else {
          cell = cell.replace(/^([BCD])\s+\+$/i, "$1+");
          if (/^\d{1,2},\d{1,2}$/.test(cell)) {
            cell = cell.replace(",", ".");
          }
        }
        normalizedCells.push(cell);
      }

      // Bước 2: Sửa lỗi chính tả tiếng Việt theo cột (Column-Aware)
      if (mode === "exam") {
        const codeIdx = normalizedCells.findIndex((c) =>
          /^\d{5,9}(?:\.[A-Za-z0-9]{1,6}){2,4}$/.test(c),
        );
        if (codeIdx !== -1 && normalizedCells[codeIdx + 1]) {
          normalizedCells[codeIdx + 1] = correctVietnameseCourseName(
            normalizedCells[codeIdx + 1],
          );
        }
      } else if (mode === "schedule") {
        const codeIdx = normalizedCells.findIndex((c) =>
          /^\d{5,9}(?:\.[A-Za-z0-9]{1,6}){2,4}$/.test(c),
        );
        if (codeIdx !== -1) {
          // Cột tên lớp học phần: ngay sau Mã LHP
          if (normalizedCells[codeIdx + 1]) {
            normalizedCells[codeIdx + 1] = correctVietnameseCourseName(
              normalizedCells[codeIdx + 1],
            );
          }
          // Cột giảng viên: sau Tên LHP + Số TC
          if (normalizedCells[codeIdx + 3]) {
            normalizedCells[codeIdx + 3] = correctVietnameseLecturerName(
              normalizedCells[codeIdx + 3],
            );
          }
        }
      } else {
        // Bảng điểm GPA: tìm cột Mã HP / Mã LHP để sửa cột tên môn ngay sau nó
        const codeIdx = normalizedCells.findIndex((c) =>
          /^\d{5,9}(?:\.[A-Za-z0-9]{1,6}){0,4}$/.test(c),
        );
        if (codeIdx !== -1 && normalizedCells[codeIdx + 1]) {
          normalizedCells[codeIdx + 1] = correctVietnameseCourseName(
            normalizedCells[codeIdx + 1],
          );
        }
      }

      return normalizedCells.join("\t").trimEnd();
    })
    .filter((line) => line.trim().length > 0)
    .join("\n");
}
