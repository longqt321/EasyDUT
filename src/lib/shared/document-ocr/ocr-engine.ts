import type * as OrtTypes from "onnxruntime-web/wasm";
import { ctcGreedyDecode } from "./viesvtr-charset";
import {
  prepareCellTensor,
  segmentImageIntoGrid,
  sourceToCanvas,
} from "./table-segmenter";
import type { LowConfidenceLine, OcrProgress } from "./types";

const MODEL_URL =
  "https://huggingface.co/ngocthua830/viesvtr/resolve/main/weights/viesvtr_v7.onnx";
const CACHE_NAME = "easydut-viesvtr-v7";
const ORT_WASM_CDN =
  "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";

let ortModulePromise: Promise<typeof OrtTypes> | null = null;
let sessionPromise: Promise<OrtTypes.InferenceSession> | null = null;

async function getOrt(): Promise<typeof OrtTypes> {
  if (!ortModulePromise) {
    ortModulePromise = import("onnxruntime-web/wasm").then((ort) => {
      ort.env.wasm.wasmPaths = ORT_WASM_CDN;
      // Dùng 1 thread để không yêu cầu COOP/COEP SharedArrayBuffer trên static hosting
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.simd = true;
      return ort;
    });
  }
  return ortModulePromise;
}

/**
 * Tải file model VieSVTR v7 ONNX (~29.2 MB) kèm cache vĩnh viễn qua Browser Cache API.
 * Lần đầu tải hiển thị tiến trình MB; các lần sau đọc tức thì từ cache offline.
 */
async function loadModelBuffer(
  onProgress?: (p: OcrProgress) => void,
): Promise<ArrayBuffer> {
  if (typeof caches !== "undefined") {
    try {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(MODEL_URL);
      if (cached) {
        onProgress?.({
          stage: "Đang nạp mô hình AI tiếng Việt từ bộ nhớ đệm...",
          percent: 15,
        });
        return await cached.arrayBuffer();
      }
    } catch {
      // Cache API có thể bị hạn chế ở chế độ ẩn danh — tiếp tục tải trực tiếp
    }
  }

  onProgress?.({
    stage: "Đang tải mô hình AI tiếng Việt VieSVTR (~29 MB, chỉ tải 1 lần đầu)...",
    percent: 5,
  });

  const response = await fetch(MODEL_URL, { mode: "cors" });
  if (!response.ok) {
    throw new Error(
      `Không thể tải mô hình AI tiếng Việt (HTTP ${response.status}).`,
    );
  }

  const totalBytes = Number(response.headers.get("content-length") ?? 0);
  const reader = response.body?.getReader();

  let buffer: ArrayBuffer;
  if (!reader) {
    buffer = await response.arrayBuffer();
  } else {
    const chunks: Uint8Array[] = [];
    let loaded = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loaded += value.byteLength;
        if (totalBytes > 0) {
          const mb = (loaded / 1024 / 1024).toFixed(1);
          const totalMb = (totalBytes / 1024 / 1024).toFixed(1);
          const pct = Math.min(45, 5 + Math.round((loaded / totalBytes) * 40));
          onProgress?.({
            stage: `Đang tải mô hình AI tiếng Việt (${mb}/${totalMb} MB — lưu cache cho lần sau)...`,
            percent: pct,
          });
        }
      }
    }
    const merged = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    buffer = merged.buffer;
  }

  // Lưu vào Cache API cho các lần quét sau (chạy 100% offline)
  if (typeof caches !== "undefined") {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(
        MODEL_URL,
        new Response(buffer.slice(0), {
          headers: { "Content-Type": "application/octet-stream" },
        }),
      );
    } catch {
      // Bỏ qua nếu trình duyệt giới hạn quota cache
    }
  }

  return buffer;
}

async function getSession(
  onProgress?: (p: OcrProgress) => void,
): Promise<{ ort: typeof OrtTypes; session: OrtTypes.InferenceSession }> {
  const ort = await getOrt();
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const modelBytes = await loadModelBuffer(onProgress);
      onProgress?.({
        stage: "Đang khởi tạo bộ máy ONNX Runtime WASM...",
        percent: 48,
      });
      return ort.InferenceSession.create(modelBytes, {
        executionProviders: ["wasm"],
        graphOptimizationLevel: "all",
      });
    })().catch((err) => {
      sessionPromise = null;
      throw err;
    });
  }
  const session = await sessionPromise;
  return { ort, session };
}

/**
 * Nhận diện bảng từ ảnh (Blob hoặc Canvas) bằng kiến trúc:
 * Cắt từng ô bảng (Cell-by-Cell Grid Crop / Projection) → VieSVTR v7 ONNX (WASM CPU).
 */
export async function recognizeImageSource(
  source: Blob | HTMLCanvasElement,
  onProgress?: (p: OcrProgress) => void,
): Promise<{
  tsv: string;
  confidence: number;
  lowConfidenceLines: LowConfidenceLine[];
}> {
  const { ort, session } = await getSession(onProgress);

  onProgress?.({ stage: "Đang phân tách dòng & ô bảng...", percent: 52 });
  const canvas = await sourceToCanvas(source);
  const { rows } = segmentImageIntoGrid(canvas);

  if (rows.length === 0) {
    return { tsv: "", confidence: 0, lowConfidenceLines: [] };
  }

  const inputName = session.inputNames[0];
  const outputName = session.outputNames[0];
  const workCanvas = document.createElement("canvas");

  const totalCells = rows.reduce((sum, r) => sum + r.length, 0);
  let doneCells = 0;

  const outputLines: string[] = [];
  const lowConfidenceLines: LowConfidenceLine[] = [];
  let rowConfSum = 0;
  let validRowCount = 0;

  for (let rIdx = 0; rIdx < rows.length; rIdx++) {
    const rowCells = rows[rIdx];
    const texts: string[] = [];
    let cellConfSum = 0;
    let nonEmptyCells = 0;

    for (let cIdx = 0; cIdx < rowCells.length; cIdx++) {
      const prepared = prepareCellTensor(canvas, rowCells[cIdx], workCanvas);
      doneCells++;

      if (!prepared) {
        texts.push("");
        continue;
      }

      const tensor = new ort.Tensor("float32", prepared.data, [
        1,
        3,
        prepared.height,
        prepared.width,
      ]);
      const outputs = await session.run({ [inputName]: tensor });
      const outTensor = outputs[outputName];
      const logits = outTensor.data as Float32Array;
      const [, seqLen, vocabSize] = outTensor.dims;

      const { text, confidence } = ctcGreedyDecode(logits, seqLen, vocabSize);
      texts.push(text);
      if (text) {
        cellConfSum += confidence;
        nonEmptyCells++;
      }

      // Nhường main thread mỗi 3 ô để giao diện & thanh tiến trình luôn mượt trên máy yếu
      if (doneCells % 3 === 0) {
        const pct = Math.min(
          97,
          54 + Math.round((doneCells / Math.max(1, totalCells)) * 43),
        );
        onProgress?.({
          stage: `Đang nhận diện ô ${doneCells}/${totalCells}...`,
          percent: pct,
        });
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }

    const lineText = texts.join("\t").trimEnd();
    if (lineText.trim().length > 0) {
      outputLines.push(lineText);
      const rowConf =
        nonEmptyCells > 0 ? Math.round(cellConfSum / nonEmptyCells) : 0;
      rowConfSum += rowConf;
      validRowCount++;

      if (rowConf < 75) {
        lowConfidenceLines.push({
          lineNumber: outputLines.length,
          text: lineText,
          confidence: rowConf,
        });
      }
    }
  }

  return {
    tsv: outputLines.join("\n"),
    confidence:
      validRowCount > 0 ? Math.round(rowConfSum / validRowCount) : 0,
    lowConfidenceLines,
  };
}
