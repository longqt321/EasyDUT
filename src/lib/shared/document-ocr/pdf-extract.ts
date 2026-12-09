import { reconstructTableFromPdfItems } from "./layout-reconstruct";
import { recognizeImageSource } from "./ocr-engine";
import type {
  DocumentExtractResult,
  LowConfidenceLine,
  OcrProgress,
  PdfTextBox,
} from "./types";

const MIN_TEXT_CHARS_PER_PAGE = 25;

export async function extractPdfToTsv(
  file: Blob,
  onProgress?: (p: OcrProgress) => void,
): Promise<Omit<DocumentExtractResult, "tsv"> & { rawTsv: string }> {
  onProgress?.({ stage: "Đang mở tài liệu PDF...", percent: 10 });

  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const pageCount = pdf.numPages;
  const pageTsvs: string[] = [];
  const allLowConfidence: LowConfidenceLine[] = [];
  let usedOcr = false;
  let totalConfidence = 0;

  for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
    const basePct = Math.round(((pageNum - 1) / pageCount) * 85) + 10;
    onProgress?.({
      stage: `Đang đọc trang ${pageNum}/${pageCount}...`,
      percent: basePct,
    });

    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();

    const boxes: PdfTextBox[] = [];
    let totalChars = 0;
    for (const item of textContent.items) {
      if ("str" in item && typeof item.str === "string") {
        const trimmed = item.str.trim();
        if (!trimmed) continue;
        totalChars += trimmed.length;
        boxes.push({
          text: trimmed,
          x: item.transform[4] ?? 0,
          y: item.transform[5] ?? 0,
          width: item.width ?? 0,
          height: Math.abs(item.height || item.transform[3] || 10),
        });
      }
    }

    if (totalChars >= MIN_TEXT_CHARS_PER_PAGE) {
      pageTsvs.push(reconstructTableFromPdfItems(boxes));
      totalConfidence += 100;
    } else {
      // PDF scan không có text layer → render sang Canvas và chạy OCR
      usedOcr = true;
      const viewport = page.getViewport({ scale: 2.5 });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      }

      const ocrResult = await recognizeImageSource(canvas, (p) => {
        onProgress?.({
          stage: `Trang ${pageNum}/${pageCount} (PDF scan): ${p.stage}`,
          percent: Math.min(98, basePct + Math.round(p.percent * (85 / pageCount / 100))),
        });
      });

      pageTsvs.push(ocrResult.tsv);
      totalConfidence += ocrResult.confidence;
      allLowConfidence.push(...ocrResult.lowConfidenceLines);
    }
  }

  onProgress?.({ stage: "Hoàn tất trích xuất PDF", percent: 100 });

  return {
    rawTsv: pageTsvs.filter(Boolean).join("\n"),
    sourceType: usedOcr ? "pdf-ocr" : "pdf-text",
    confidence: pageCount > 0 ? Math.round(totalConfidence / pageCount) : 0,
    lowConfidenceLines: allLowConfidence,
    pageCount,
  };
}
