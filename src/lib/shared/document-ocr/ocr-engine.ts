import type Tesseract from "tesseract.js";
import { reconstructTableFromBoxes } from "./layout-reconstruct";
import { preprocessImageToCanvas } from "./image-preprocess";
import type { LowConfidenceLine, OcrProgress, WordBox } from "./types";

let workerPromise: Promise<Tesseract.Worker> | null = null;
let activeProgressCallback: ((p: OcrProgress) => void) | null = null;

function mapLoggerStatus(status: string): string {
  if (status.includes("loading tesseract")) return "Đang khởi tạo bộ máy OCR...";
  if (status.includes("loading language")) {
    return "Đang tải bộ ngôn ngữ tiếng Việt (lần đầu, tự lưu cache)...";
  }
  if (status.includes("initializing")) return "Đang chuẩn bị mô hình nhận diện...";
  if (status.includes("recognizing")) return "Đang nhận diện văn bản & bảng...";
  return "Đang xử lý ảnh...";
}

async function getOcrWorker(): Promise<Tesseract.Worker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const tesseract = await import("tesseract.js");
      const worker = await tesseract.createWorker("vie+eng", tesseract.OEM.LSTM_ONLY, {
        logger: (msg) => {
          if (!activeProgressCallback) return;
          const percent = Math.round((msg.progress ?? 0) * 100);
          activeProgressCallback({
            stage: mapLoggerStatus(msg.status ?? ""),
            percent,
          });
        },
      });
      await worker.setParameters({
        tessedit_pageseg_mode: tesseract.PSM.SINGLE_BLOCK,
        preserve_interword_spaces: "1",
      });
      return worker;
    })().catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

function extractWordBoxes(page: Tesseract.Page): WordBox[] {
  const words: WordBox[] = [];
  if (!page.blocks) return words;

  for (const block of page.blocks) {
    for (const para of block.paragraphs) {
      for (const line of para.lines) {
        for (const word of line.words) {
          words.push({
            text: word.text,
            x0: word.bbox.x0,
            y0: word.bbox.y0,
            x1: word.bbox.x1,
            y1: word.bbox.y1,
            confidence: word.confidence,
          });
        }
      }
    }
  }
  return words;
}

export async function recognizeImageSource(
  source: Blob | HTMLCanvasElement,
  onProgress?: (p: OcrProgress) => void,
): Promise<{
  tsv: string;
  confidence: number;
  lowConfidenceLines: LowConfidenceLine[];
}> {
  onProgress?.({ stage: "Đang làm nét ảnh & tách đường kẻ bảng...", percent: 8 });
  const { canvas, columnBoundaries } = await preprocessImageToCanvas(source);

  activeProgressCallback = onProgress ?? null;
  try {
    const worker = await getOcrWorker();
    const { data } = await worker.recognize(
      canvas,
      {},
      { blocks: true, text: true },
    );

    const words = extractWordBoxes(data);
    if (words.length > 0) {
      return reconstructTableFromBoxes(words, columnBoundaries);
    }

    return {
      tsv: data.text ?? "",
      confidence: Math.round(data.confidence ?? 0),
      lowConfidenceLines: [],
    };
  } finally {
    activeProgressCallback = null;
  }
}
