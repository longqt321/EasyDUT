import type { DocumentMode } from "./types";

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

/**
 * Hậu xử lý TSV đầu ra từ OCR/PDF theo ngữ cảnh DUT (TKB hoặc Bảng điểm).
 */
export function postProcessDutTsv(tsv: string, mode: DocumentMode): string {
  if (!tsv.trim()) return "";

  return tsv
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => {
      const cells = line.split("\t").map((rawCell, colIdx) => {
        // Bỏ ký tự viền bảng dính ở đầu/cuối ô
        let cell = rawCell.replace(/^[|¦│\[\]]+\s*/, "").replace(/\s*[|¦│\[\]]+$/, "").trim();
        if (!cell) return "";

        // Cột STT đầu dòng có thể bị dính dấu chấm từ đường kẻ: "1." → "1"
        if (colIdx === 0 && /^\d+\.$/.test(cell)) {
          cell = cell.slice(0, -1);
        }

        if (mode === "schedule") {
          // Tách trường hợp mã LHP bị dính liền với tên môn: "1020373.2620.23.15Xửlýánh"
          const glued = cell.match(
            /^([0-9OoIl]{5,9}[.,][0-9OoIl]{2,4}[.,][0-9OoIl]{2}[.,][0-9OoIl]{2})([^\s\t0-9.].+)$/,
          );
          if (glued) {
            cell = `${repairDutCourseCode(glued[1])}\t${glued[2].trim()}`;
          } else {
            cell = repairDutCourseCode(cell);
            cell = repairScheduleCell(cell);
            cell = repairWeeksCell(cell);
          }
        } else {
          // Chuẩn hóa điểm chữ bị tách dấu +: "B +" → "B+"
          cell = cell.replace(/^([BCD])\s+\+$/i, "$1+");
          // Chuẩn hóa điểm thập phân dấu phẩy: "8,5" → "8.5"
          if (/^\d{1,2},\d{1,2}$/.test(cell)) {
            cell = cell.replace(",", ".");
          }
        }
        return cell;
      });

      return cells.join("\t").trimEnd();
    })
    .filter((line) => line.trim().length > 0)
    .join("\n");
}
