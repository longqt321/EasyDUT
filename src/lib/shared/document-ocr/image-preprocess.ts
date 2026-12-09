/**
 * Tiền xử lý ảnh trên Canvas trước khi đưa vào Tesseract WASM:
 * - Upscale động lên bề rộng mục tiêu (~2400px, giới hạn 3600px) để chữ nhỏ & dấu tiếng Việt nét hơn.
 * - Chuyển xám theo độ sáng + giãn tương phản nhẹ (không binarization gắt làm mất dấu sắc/huyền/hỏi/ngã).
 */
export async function preprocessImageToCanvas(
  source: Blob | HTMLCanvasElement,
): Promise<HTMLCanvasElement> {
  let srcCanvas: HTMLCanvasElement;

  if (source instanceof HTMLCanvasElement) {
    srcCanvas = source;
  } else {
    const bitmap = await createImageBitmap(source);
    const targetWidth = Math.min(3600, Math.max(bitmap.width, Math.round(bitmap.width * 2.2), 2200));
    const scale = Math.min(3, targetWidth / Math.max(1, bitmap.width));
    const width = Math.min(3600, Math.round(bitmap.width * scale));
    const height = Math.min(3600, Math.round(bitmap.height * scale));

    srcCanvas = document.createElement("canvas");
    srcCanvas.width = width;
    srcCanvas.height = height;
    const ctx = srcCanvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return srcCanvas;
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
  }

  const ctx = srcCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return srcCanvas;

  const { width, height } = srcCanvas;
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  // Chuyển xám theo độ sáng chuẩn Rec.709 + tăng tương phản nhẹ (factor 1.25)
  const contrast = 1.25;
  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    const adjusted = Math.max(0, Math.min(255, (lum - 128) * contrast + 128));
    data[i] = adjusted;
    data[i + 1] = adjusted;
    data[i + 2] = adjusted;
  }
  ctx.putImageData(imageData, 0, 0);

  return srcCanvas;
}
