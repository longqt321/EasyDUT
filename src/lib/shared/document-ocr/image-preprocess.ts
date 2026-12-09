export interface PreprocessedImage {
  canvas: HTMLCanvasElement;
  /** Tọa độ X các đường kẻ cột dọc phát hiện được từ bảng (nếu có) */
  columnBoundaries: number[];
}

/**
 * Tìm các nhóm chỉ số liên tiếp (độ dày đường kẻ 1..5px) và trả về tâm mỗi đường kẻ.
 */
function clusterIndices(indices: number[], maxGap = 4): number[] {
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
 * Tiền xử lý ảnh trên Canvas trước khi đưa vào Tesseract WASM:
 * 1. Upscale động lên bề rộng mục tiêu (~2600px, tối đa 3800px) để giữ sắc nét dấu tiếng Việt.
 * 2. Phát hiện đường kẻ dọc & ngang của bảng (nếu là ảnh chụp bảng ĐKHP/Bảng điểm).
 * 3. Xóa sạch đường kẻ bảng (tránh OCR đọc nhầm thành `|`, `.`, `¬`, hoặc dính cột) và đưa nền xám nhạt về trắng tinh.
 * 4. Giãn tương phản nhẹ giữ nguyên dấu tiếng Việt.
 */
export async function preprocessImageToCanvas(
  source: Blob | HTMLCanvasElement,
): Promise<PreprocessedImage> {
  let srcCanvas: HTMLCanvasElement;

  if (source instanceof HTMLCanvasElement) {
    srcCanvas = source;
  } else {
    const bitmap = await createImageBitmap(source);
    const targetWidth = Math.min(
      3800,
      Math.max(bitmap.width, Math.round(bitmap.width * 2.5), 2600),
    );
    const scale = Math.min(3.2, targetWidth / Math.max(1, bitmap.width));
    const width = Math.min(3800, Math.round(bitmap.width * scale));
    const height = Math.min(3800, Math.round(bitmap.height * scale));

    srcCanvas = document.createElement("canvas");
    srcCanvas.width = width;
    srcCanvas.height = height;
    const ctx = srcCanvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return { canvas: srcCanvas, columnBoundaries: [] };
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
  }

  const ctx = srcCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { canvas: srcCanvas, columnBoundaries: [] };

  const { width, height } = srcCanvas;
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  // Bước 1: Tính mảng độ sáng (luminance) 1 chiều
  const lum = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    lum[p] = Math.round(
      0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2],
    );
  }

  // Bước 2: Phát hiện đường kẻ bảng ngang & dọc (pixel không phải trắng: lum < 232)
  const vLineCols: number[] = [];
  const vThreshold = Math.round(height * 0.55);
  for (let x = 0; x < width; x++) {
    let nonWhite = 0;
    for (let y = 0; y < height; y++) {
      if (lum[y * width + x] < 232) nonWhite++;
    }
    if (nonWhite >= vThreshold) {
      vLineCols.push(x);
    }
  }

  const hLineRows: number[] = [];
  const hThreshold = Math.round(width * 0.55);
  for (let y = 0; y < height; y++) {
    let nonWhite = 0;
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      if (lum[rowOffset + x] < 232) nonWhite++;
    }
    if (nonWhite >= hThreshold) {
      hLineRows.push(y);
    }
  }

  const columnBoundaries = clusterIndices(vLineCols, 6);

  // Bước 3: Xóa đường kẻ bảng (tô trắng dải ±2px quanh đường kẻ dọc/ngang đã phát hiện)
  const clearV = new Uint8Array(width);
  for (const x of vLineCols) {
    for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx;
      if (nx >= 0 && nx < width) clearV[nx] = 1;
    }
  }

  const clearH = new Uint8Array(height);
  for (const y of hLineRows) {
    for (let dy = -2; dy <= 2; dy++) {
      const ny = y + dy;
      if (ny >= 0 && ny < height) clearH[ny] = 1;
    }
  }

  // Bước 4: Đưa nền xám nhạt (lum >= 225) & đường kẻ về trắng tinh, giữ nét chữ tương phản tốt
  const contrast = 1.22;
  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    const isHLine = clearH[y] === 1;
    for (let x = 0; x < width; x++) {
      const p = rowOffset + x;
      const i = p * 4;
      let val: number;
      if (isHLine || clearV[x] === 1 || lum[p] >= 225) {
        val = 255;
      } else {
        val = Math.max(0, Math.min(255, Math.round((lum[p] - 128) * contrast + 128)));
      }
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
      data[i + 3] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return { canvas: srcCanvas, columnBoundaries };
}
