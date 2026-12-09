/**
 * Bảng 229 ký tự chuẩn VietOCR dùng bởi VieSVTR v7 (ngocthua830/viesvtr).
 * Index 0 là CTC blank; các ký tự thực bắt đầu từ index 1.
 */
export const VIETOCR_VOCAB =
  "aAàÀảẢãÃáÁạẠăĂằẰẳẲẵẴắẮặẶâÂầẦẩẨẫẪấẤậẬbBcCdDđĐeEèÈẻẺẽẼéÉẹẸêÊềỀểỂễỄếẾệỆ" +
  "fFgGhHiIìÌỉỈĩĨíÍịỊjJkKlLmMnNoOòÒỏỎõÕóÓọỌôÔồỒổỔỗỖốỐộỘơƠờỜởỞỡỠớỚợỢpPqQrR" +
  "sStTuUùÙủỦũŨúÚụỤưƯừỪửỬữỮứỨựỰvVwWxXyYỳỲỷỶỹỸýÝỵỴzZ0123456789" +
  "!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~ ";

const CHARS = Array.from(VIETOCR_VOCAB);

/**
 * Giải mã CTC greedy từ tensor logits đầu ra của VieSVTR v7 (shape: [1, T, V]).
 * Trả về chuỗi đã giải mã và độ tin cậy trung bình (0..100) trên các bước non-blank.
 */
export function ctcGreedyDecode(
  logits: Float32Array,
  seqLen: number,
  vocabSize: number,
): { text: string; confidence: number } {
  const outChars: string[] = [];
  let prevIdx = -1;
  let probSum = 0;
  let emittedCount = 0;

  for (let t = 0; t < seqLen; t++) {
    const offset = t * vocabSize;
    let bestIdx = 0;
    let bestVal = logits[offset];

    for (let v = 1; v < vocabSize; v++) {
      const val = logits[offset + v];
      if (val > bestVal) {
        bestVal = val;
        bestIdx = v;
      }
    }

    if (bestIdx !== 0 && bestIdx !== prevIdx) {
      const ch = CHARS[bestIdx - 1];
      if (ch !== undefined) {
        outChars.push(ch);
        // Softmax xác suất cho bước non-blank được chọn
        let expSum = 0;
        for (let v = 0; v < vocabSize; v++) {
          expSum += Math.exp(logits[offset + v] - bestVal);
        }
        probSum += 1 / expSum;
        emittedCount++;
      }
    }
    prevIdx = bestIdx;
  }

  return {
    text: outChars.join("").trim(),
    confidence:
      emittedCount > 0 ? Math.round((probSum / emittedCount) * 100) : 0,
  };
}
