export interface CellRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SegmentedTable {
  rows: CellRect[][];
  strategy: "grid" | "projection";
}

const VIESVTR_HEIGHT = 64;
const VIESVTR_W_STRIDE = 4;
const VIESVTR_W_MIN = 32;
const VIESVTR_W_MAX = 1600;

function clusterIndices(indices: number[], maxGap = 3): number[] {
  if (indices.length === 0) return [];
  const centers: number[] = [];
  let start = indices[0];
  let prev = indices[0];

  for (let i = 1; i < indices.length; i++) {
    if (indices[i] - prev <= maxGap) {
      prev = indices[i];
    } else {
      centers.push(Math.round((start + prev) / 2));
      start = indices[i];
      prev = indices[i];
    }
  }
  centers.push(Math.round((start + prev) / 2));
  return centers;
}

/**
 * Chuyển Blob ảnh thành Canvas RGB giữ nguyên độ phân giải gốc (không phóng to cả trang tốn RAM).
 */
export async function sourceToCanvas(
  source: Blob | HTMLCanvasElement,
): Promise<HTMLCanvasElement> {
  if (source instanceof HTMLCanvasElement) return source;
  const bitmap = await createImageBitmap(source);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0);
  }
  bitmap.close();
  return canvas;
}

/**
 * Phân tách ảnh bảng thành các ô (CellRect) theo 2 chiến lược:
 * 1. "grid": Phát hiện đường kẻ ngang & dọc của bảng (kể cả đường kẻ trắng trên nền xanh header và kẻ xám nhạt ở thân bảng).
 * 2. "projection": Fallback cho ảnh không có đường kẻ — tách dòng & tách cột bằng chiếu pixel ngang/dọc.
 */
export function segmentImageIntoGrid(canvas: HTMLCanvasElement): SegmentedTable {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { rows: [], strategy: "projection" };

  const { width: w, height: h } = canvas;
  const { data } = ctx.getImageData(0, 0, w, h);

  const lum = new Uint8Array(w * h);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    lum[p] = Math.round(
      0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2],
    );
  }

  // 1. Tìm các dải dòng kẻ ngang (bao gồm cả thanh tiêu đề màu đậm)
  const hBorderMask = new Uint8Array(h);
  const hMinCount = Math.round(w * 0.72);
  for (let y = 0; y < h; y++) {
    const rowOffset = y * w;
    let dark = 0;
    for (let x = 0; x < w; x++) {
      if (lum[rowOffset + x] < 244) dark++;
    }
    if (dark >= hMinCount) hBorderMask[y] = 1;
  }

  // Gom các dải ngang liên tiếp → phần thân mỗi dòng dữ liệu nằm giữa 2 dải kẻ
  const hBands: [number, number][] = [];
  for (let y = 0; y < h; y++) {
    if (hBorderMask[y] === 1) {
      if (hBands.length === 0 || y - hBands[hBands.length - 1][1] > 2) {
        hBands.push([y, y]);
      } else {
        hBands[hBands.length - 1][1] = y;
      }
    }
  }

  const dataRowBands: [number, number][] = [];
  for (let i = 0; i < hBands.length - 1; i++) {
    const y0 = hBands[i][1];
    const y1 = hBands[i + 1][0];
    if (y1 - y0 >= 12) {
      dataRowBands.push([y0, y1]);
    }
  }

  // 2. Tìm đường kẻ cột dọc trong vùng thân bảng (bỏ qua header đậm ở trên cùng)
  const bodyY0 = dataRowBands.length > 0 ? dataRowBands[0][0] : Math.round(h * 0.2);
  const bodyY1 =
    dataRowBands.length > 0 ? dataRowBands[dataRowBands.length - 1][1] : h;
  const bodyH = Math.max(1, bodyY1 - bodyY0);
  const vMinCount = Math.round(bodyH * 0.72);

  const vCols: number[] = [];
  for (let x = 0; x < w; x++) {
    let borderPx = 0;
    for (let y = bodyY0; y < bodyY1; y++) {
      if (lum[y * w + x] < 249) borderPx++;
    }
    if (borderPx >= vMinCount) {
      vCols.push(x);
    }
  }

  // Bổ sung đường kẻ dọc màu sáng bên trong dải header tối màu (nếu có)
  if (hBands.length > 0 && hBands[0][1] - hBands[0][0] >= 12) {
    const hy0 = hBands[0][0] + 2;
    const hy1 = hBands[0][1] - 2;
    const hh = Math.max(1, hy1 - hy0);
    const headerBrightMin = Math.round(hh * 0.75);
    for (let x = 0; x < w; x++) {
      let bright = 0;
      for (let y = hy0; y < hy1; y++) {
        if (lum[y * w + x] > 180) bright++;
      }
      if (bright >= headerBrightMin) {
        vCols.push(x);
      }
    }
    vCols.sort((a, b) => a - b);
  }

  const colX = clusterIndices(vCols, 3);
  if (colX.length > 0 && colX[0] > 15) colX.unshift(0);
  if (colX.length > 0 && w - colX[colX.length - 1] > 15) colX.push(w - 1);

  if (dataRowBands.length >= 1 && colX.length >= 3) {
    const rows: CellRect[][] = dataRowBands.map(([y0, y1]) => {
      const cells: CellRect[] = [];
      for (let c = 0; c < colX.length - 1; c++) {
        const cw = colX[c + 1] - colX[c];
        if (cw >= 8) {
          cells.push({ x: colX[c], y: y0, w: cw, h: y1 - y0 });
        }
      }
      return cells;
    });
    return { rows, strategy: "grid" };
  }

  // 3. Fallback: Projection Profile cho ảnh không có đường kẻ bảng
  const rowActive = new Uint8Array(h);
  for (let y = 0; y < h; y++) {
    const rowOffset = y * w;
    let ink = 0;
    for (let x = 0; x < w; x++) {
      if (lum[rowOffset + x] < 200) ink++;
    }
    if (ink >= 3) rowActive[y] = 1;
  }

  const lineBands: [number, number][] = [];
  let inLine = false;
  let lineStart = 0;
  for (let y = 0; y < h; y++) {
    if (rowActive[y] === 1 && !inLine) {
      inLine = true;
      lineStart = y;
    } else if (rowActive[y] === 0 && inLine) {
      inLine = false;
      if (y - lineStart >= 6) {
        lineBands.push([Math.max(0, lineStart - 3), Math.min(h, y + 3)]);
      }
    }
  }
  if (inLine && h - lineStart >= 6) {
    lineBands.push([Math.max(0, lineStart - 3), h]);
  }

  const rows: CellRect[][] = lineBands.map(([y0, y1]) => {
    const lh = y1 - y0;
    const gapThreshold = Math.max(14, Math.round(lh * 1.4));
    const colActive = new Uint8Array(w);
    for (let x = 0; x < w; x++) {
      for (let y = y0; y < y1; y++) {
        if (lum[y * w + x] < 200) {
          colActive[x] = 1;
          break;
        }
      }
    }

    const cells: CellRect[] = [];
    let cStart = -1;
    let emptyRun = 0;
    let lastInk = -1;

    for (let x = 0; x < w; x++) {
      if (colActive[x] === 1) {
        if (cStart === -1) cStart = x;
        lastInk = x;
        emptyRun = 0;
      } else if (cStart !== -1) {
        emptyRun++;
        if (emptyRun >= gapThreshold) {
          cells.push({
            x: Math.max(0, cStart - 3),
            y: y0,
            w: Math.min(w, lastInk + 4) - Math.max(0, cStart - 3),
            h: lh,
          });
          cStart = -1;
          emptyRun = 0;
        }
      }
    }
    if (cStart !== -1 && lastInk >= cStart) {
      cells.push({
        x: Math.max(0, cStart - 3),
        y: y0,
        w: Math.min(w, lastInk + 4) - Math.max(0, cStart - 3),
        h: lh,
      });
    }

    return cells;
  });

  return { rows: rows.filter((r) => r.length > 0), strategy: "projection" };
}

/**
 * Cắt gọn vùng chữ bên trong 1 ô, thêm viền trắng 4px, resize về chiều cao 64px (rộng bội số của 4)
 * và chuyển sang Float32Array CHW chuẩn hóa [-1, 1] cho VieSVTR v7.
 * Trả về null nếu ô trống (không có mực chữ).
 */
export function prepareCellTensor(
  sourceCanvas: HTMLCanvasElement,
  rect: CellRect,
  workCanvas: HTMLCanvasElement,
): { data: Float32Array; width: number; height: number } | null {
  const srcCtx = sourceCanvas.getContext("2d", { willReadFrequently: true });
  if (!srcCtx) return null;

  const padTrim = rect.w > 12 && rect.h > 12 ? 2 : 0;
  const cx = Math.min(sourceCanvas.width - 1, Math.max(0, rect.x + padTrim));
  const cy = Math.min(sourceCanvas.height - 1, Math.max(0, rect.y + padTrim));
  const cw = Math.max(1, Math.min(sourceCanvas.width - cx, rect.w - padTrim * 2));
  const ch = Math.max(1, Math.min(sourceCanvas.height - cy, rect.h - padTrim * 2));

  const cellData = srcCtx.getImageData(cx, cy, cw, ch).data;

  // Tìm bounding box khít quanh nét chữ (lum < 215)
  let minX = cw;
  let minY = ch;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const idx = (y * cw + x) * 4;
      const lum =
        0.2126 * cellData[idx] +
        0.7152 * cellData[idx + 1] +
        0.0722 * cellData[idx + 2];
      if (lum < 215) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // Ô trống hoặc chỉ có vài chấm nhiễu
  if (maxX < minX || maxY < minY || (maxX - minX + 1) * (maxY - minY + 1) < 6) {
    return null;
  }

  const pad = 4;
  const tx0 = Math.max(0, minX - pad);
  const ty0 = Math.max(0, minY - pad);
  const tw0 = Math.min(cw, maxX + pad + 1) - tx0;
  const th0 = Math.min(ch, maxY + pad + 1) - ty0;

  let targetW = Math.ceil((VIESVTR_HEIGHT * tw0) / Math.max(1, th0));
  targetW = Math.ceil(targetW / VIESVTR_W_STRIDE) * VIESVTR_W_STRIDE;
  targetW = Math.max(VIESVTR_W_MIN, Math.min(targetW, VIESVTR_W_MAX));

  workCanvas.width = targetW;
  workCanvas.height = VIESVTR_HEIGHT;
  const wCtx = workCanvas.getContext("2d", { willReadFrequently: true });
  if (!wCtx) return null;

  wCtx.imageSmoothingEnabled = true;
  wCtx.imageSmoothingQuality = "high";
  wCtx.fillStyle = "#ffffff";
  wCtx.fillRect(0, 0, targetW, VIESVTR_HEIGHT);
  wCtx.drawImage(
    sourceCanvas,
    cx + tx0,
    cy + ty0,
    tw0,
    th0,
    0,
    0,
    targetW,
    VIESVTR_HEIGHT,
  );

  const rgba = wCtx.getImageData(0, 0, targetW, VIESVTR_HEIGHT).data;
  const planeSize = targetW * VIESVTR_HEIGHT;
  const tensorData = new Float32Array(3 * planeSize);

  for (let p = 0, i = 0; p < planeSize; p++, i += 4) {
    tensorData[p] = (rgba[i] / 255 - 0.5) / 0.5; // R
    tensorData[planeSize + p] = (rgba[i + 1] / 255 - 0.5) / 0.5; // G
    tensorData[2 * planeSize + p] = (rgba[i + 2] / 255 - 0.5) / 0.5; // B
  }

  return { data: tensorData, width: targetW, height: VIESVTR_HEIGHT };
}
