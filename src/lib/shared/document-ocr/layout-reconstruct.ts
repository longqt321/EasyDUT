import type { LowConfidenceLine, PdfTextBox, WordBox } from "./types";

const BORDER_NOISE_REGEX = /^[|¦┃│─━_—–\[\]]+$/;

function median(values: number[], fallback: number): number {
  if (values.length === 0) return fallback;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

/**
 * Tái dựng bảng TSV từ tập các Word Bounding Boxes của Tesseract.
 * Gom từ theo trục Y thành dòng, và chèn `\t` khi khoảng cách ngang giữa 2 từ vượt ngưỡng cột.
 */
export function reconstructTableFromBoxes(
  words: WordBox[],
  columnBoundaries: number[] = [],
): {
  tsv: string;
  confidence: number;
  lowConfidenceLines: LowConfidenceLine[];
} {
  const cleaned = words
    .map((w) => ({ ...w, text: w.text.trim() }))
    .filter((w) => w.text.length > 0 && !BORDER_NOISE_REGEX.test(w.text));

  if (cleaned.length === 0) {
    return { tsv: "", confidence: 0, lowConfidenceLines: [] };
  }

  const heights = cleaned.map((w) => Math.max(1, w.y1 - w.y0));
  const charWidths = cleaned
    .filter((w) => w.text.length >= 2)
    .map((w) => (w.x1 - w.x0) / w.text.length);

  const medHeight = median(heights, 16);
  const medCharWidth = median(charWidths, medHeight * 0.5);
  const rowTolerance = Math.max(6, medHeight * 0.65);
  const colGapThreshold = Math.max(medCharWidth * 2.2, medHeight * 0.95);

  // Sắp xếp theo tâm Y tăng dần để gom dòng
  const sortedByY = [...cleaned].sort(
    (a, b) => (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2,
  );

  const rows: { centerY: number; words: WordBox[] }[] = [];
  for (const w of sortedByY) {
    const cy = (w.y0 + w.y1) / 2;
    const targetRow = rows.find((r) => Math.abs(r.centerY - cy) <= rowTolerance);
    if (targetRow) {
      targetRow.words.push(w);
      targetRow.centerY =
        targetRow.words.reduce((sum, item) => sum + (item.y0 + item.y1) / 2, 0) /
        targetRow.words.length;
    } else {
      rows.push({ centerY: cy, words: [w] });
    }
  }

  rows.sort((a, b) => a.centerY - b.centerY);

  const lines: string[] = [];
  const lowConfidenceLines: LowConfidenceLine[] = [];
  let totalConf = 0;

  rows.forEach((row, idx) => {
    const sortedWords = [...row.words].sort((a, b) => a.x0 - b.x0);
    const cells: string[] = [];
    let currentCell = sortedWords[0].text;

    for (let i = 1; i < sortedWords.length; i++) {
      const prev = sortedWords[i - 1];
      const curr = sortedWords[i];
      const gap = curr.x0 - prev.x1;

      const prevCenterX = (prev.x0 + prev.x1) / 2;
      const currCenterX = (curr.x0 + curr.x1) / 2;
      const crossesGridline =
        columnBoundaries.length >= 3 &&
        columnBoundaries.some((bx) => bx > prevCenterX && bx < currCenterX);

      // Nếu đã phát hiện đường kẻ bảng chuẩn thì chỉ tách cột khi băng qua đường kẻ
      // (tránh tách nhầm khoảng trắng bên trong tên giảng viên/tên môn).
      const shouldSplitColumn =
        columnBoundaries.length >= 3
          ? crossesGridline
          : gap >= colGapThreshold;

      if (shouldSplitColumn) {
        cells.push(currentCell.trim());
        currentCell = curr.text;
      } else {
        currentCell += ` ${curr.text}`;
      }
    }
    cells.push(currentCell.trim());

    const lineText = cells.join("\t");
    lines.push(lineText);

    const rowConf = Math.round(
      sortedWords.reduce((sum, w) => sum + w.confidence, 0) / sortedWords.length,
    );
    totalConf += rowConf;

    if (rowConf < 75) {
      lowConfidenceLines.push({
        lineNumber: idx + 1,
        text: lineText,
        confidence: rowConf,
      });
    }
  });

  return {
    tsv: lines.join("\n"),
    confidence: Math.round(totalConf / rows.length),
    lowConfidenceLines,
  };
}

/**
 * Tái dựng bảng TSV từ text items của PDF số (pdfjs-dist).
 * Trục Y của PDF tăng từ dưới lên trên → sắp xếp Y giảm dần.
 */
export function reconstructTableFromPdfItems(items: PdfTextBox[]): string {
  const cleaned = items
    .map((item) => ({ ...item, text: item.text.trim() }))
    .filter((item) => item.text.length > 0);

  if (cleaned.length === 0) return "";

  const medHeight = median(
    cleaned.map((i) => Math.max(1, i.height)),
    10,
  );
  const rowTolerance = Math.max(3, medHeight * 0.55);
  const colGapThreshold = Math.max(10, medHeight * 0.95);

  const sortedByY = [...cleaned].sort((a, b) => b.y - a.y);
  const rows: { y: number; items: PdfTextBox[] }[] = [];

  for (const item of sortedByY) {
    const targetRow = rows.find((r) => Math.abs(r.y - item.y) <= rowTolerance);
    if (targetRow) {
      targetRow.items.push(item);
    } else {
      rows.push({ y: item.y, items: [item] });
    }
  }

  rows.sort((a, b) => b.y - a.y);

  return rows
    .map((row) => {
      const sorted = [...row.items].sort((a, b) => a.x - b.x);
      const cells: string[] = [];
      let currentCell = sorted[0].text;

      for (let i = 1; i < sorted.length; i++) {
        const prev = sorted[i - 1];
        const curr = sorted[i];
        const gap = curr.x - (prev.x + prev.width);

        if (gap >= colGapThreshold) {
          cells.push(currentCell.trim());
          currentCell = curr.text;
        } else if (gap > 1.5) {
          currentCell += ` ${curr.text}`;
        } else {
          currentCell += curr.text;
        }
      }
      cells.push(currentCell.trim());
      return cells.join("\t");
    })
    .join("\n");
}
