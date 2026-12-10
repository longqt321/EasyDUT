export type DocumentMode = "schedule" | "grades" | "exam";

export interface OcrProgress {
  stage: string;
  /** Tiến trình 0..100 */
  percent: number;
}

export interface WordBox {
  text: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Độ tin cậy 0..100 */
  confidence: number;
}

export interface PdfTextBox {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LowConfidenceLine {
  lineNumber: number;
  text: string;
  confidence: number;
}

export interface DocumentExtractResult {
  tsv: string;
  sourceType: "image-ocr" | "pdf-text" | "pdf-ocr";
  /** Độ tin cậy trung bình 0..100 (100 với PDF text layer) */
  confidence: number;
  lowConfidenceLines: LowConfidenceLine[];
  pageCount: number;
}
