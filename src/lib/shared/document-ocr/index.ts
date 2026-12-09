import { recognizeImageSource } from "./ocr-engine";
import { extractPdfToTsv } from "./pdf-extract";
import { postProcessDutTsv } from "./post-process";
import type {
  DocumentExtractResult,
  DocumentMode,
  OcrProgress,
} from "./types";

export type {
  DocumentExtractResult,
  DocumentMode,
  LowConfidenceLine,
  OcrProgress,
} from "./types";

/**
 * Điểm vào duy nhất cho việc đọc Ảnh (PNG/JPG/WebP) hoặc PDF (số/scan) 100% client-side.
 * Trả về TSV đã chuẩn hóa theo domain DUT + độ tin cậy & cảnh báo dòng mờ.
 */
export async function extractDocumentToTsv(
  file: File | Blob,
  mode: DocumentMode,
  onProgress?: (p: OcrProgress) => void,
): Promise<DocumentExtractResult> {
  const mime = file.type.toLowerCase();
  const fileName = "name" in file ? file.name.toLowerCase() : "";
  const isPdf = mime === "application/pdf" || fileName.endsWith(".pdf");

  if (isPdf) {
    const pdfRes = await extractPdfToTsv(file, onProgress);
    return {
      tsv: postProcessDutTsv(pdfRes.rawTsv, mode),
      sourceType: pdfRes.sourceType,
      confidence: pdfRes.confidence,
      lowConfidenceLines: pdfRes.lowConfidenceLines,
      pageCount: pdfRes.pageCount,
    };
  }

  const ocrRes = await recognizeImageSource(file, onProgress);
  onProgress?.({ stage: "Đang chuẩn hóa dữ liệu DUT...", percent: 99 });
  const tsv = postProcessDutTsv(ocrRes.tsv, mode);
  onProgress?.({ stage: "Hoàn tất", percent: 100 });

  return {
    tsv,
    sourceType: "image-ocr",
    confidence: ocrRes.confidence,
    lowConfidenceLines: ocrRes.lowConfidenceLines,
    pageCount: 1,
  };
}
