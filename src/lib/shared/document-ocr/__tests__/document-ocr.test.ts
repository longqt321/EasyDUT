import { describe, expect, it } from "vitest";
import {
  reconstructTableFromBoxes,
  reconstructTableFromPdfItems,
} from "../layout-reconstruct";
import { postProcessDutTsv } from "../post-process";
import { VIETOCR_VOCAB, ctcGreedyDecode } from "../viesvtr-charset";
import type { PdfTextBox, WordBox } from "../types";

describe("reconstructTableFromBoxes", () => {
  it("clusters OCR words into rows and tab-separated columns and flags low-confidence rows", () => {
    const words: WordBox[] = [
      // Row 1 (high confidence)
      { text: "1", x0: 10, y0: 10, x1: 20, y1: 26, confidence: 96 },
      { text: "|", x0: 25, y0: 10, x1: 27, y1: 26, confidence: 50 }, // border noise
      { text: "1024010.2620.23.16", x0: 60, y0: 10, x1: 180, y1: 26, confidence: 94 },
      { text: "Khai", x0: 230, y0: 10, x1: 260, y1: 26, confidence: 92 },
      { text: "phá", x0: 265, y0: 10, x1: 290, y1: 26, confidence: 90 },
      // Row 2 (low confidence)
      { text: "2", x0: 10, y0: 50, x1: 20, y1: 66, confidence: 60 },
      { text: "1020373.2620.23.15", x0: 60, y0: 50, x1: 180, y1: 66, confidence: 65 },
    ];

    const res = reconstructTableFromBoxes(words);
    expect(res.tsv).toBe(
      "1\t1024010.2620.23.16\tKhai phá\n2\t1020373.2620.23.15",
    );
    expect(res.lowConfidenceLines).toHaveLength(1);
    expect(res.lowConfidenceLines[0].lineNumber).toBe(2);
  });
});

describe("reconstructTableFromPdfItems", () => {
  it("orders PDF text items top-to-bottom (descending Y) and splits columns by X gap", () => {
    const items: PdfTextBox[] = [
      { text: "1", x: 10, y: 700, width: 6, height: 10 },
      { text: "1024010.2620.23.16", x: 40, y: 700, width: 90, height: 10 },
      { text: "Khai phá dữ liệu", x: 160, y: 700, width: 80, height: 10 },
      { text: "2", x: 10, y: 680, width: 6, height: 10 },
      { text: "1020373.2620.23.15", x: 40, y: 680, width: 90, height: 10 },
      { text: "Xử lý ảnh", x: 160, y: 680, width: 50, height: 10 },
    ];

    const tsv = reconstructTableFromPdfItems(items);
    expect(tsv).toBe(
      "1\t1024010.2620.23.16\tKhai phá dữ liệu\n2\t1020373.2620.23.15\tXử lý ảnh",
    );
  });
});

describe("postProcessDutTsv", () => {
  it("repairs common OCR errors in DUT schedule codes, schedule slots, glued cells, and weeks", () => {
    const noisy =
      "1.\t1O24010,2620.23.16\tKhai phá dữ liệu Web\t3\tTrương Ngọc Châu\tThứ ,, 2: 1-3.E2.102\t22-25:29-40\n" +
      "2.\t1020373.2620.23.15Xửlýánh\t3\tHuỳnh Hữu Hưng\tThứ , 5: 3-5,H305\t22-25;29-40";
    const cleaned = postProcessDutTsv(noisy, "schedule");
    expect(cleaned).toBe(
      "1\t1024010.2620.23.16\tKhai phá dữ liệu Web\t3\tTrương Ngọc Châu\tThứ 2: 1-3,E2.102\t22-25;29-40\n" +
        "2\t1020373.2620.23.15\tXử lý ảnh\t3\tHuỳnh Hữu Hưng\tThứ 5: 3-5,H305\t22-25;29-40",
    );
  });

  it("repairs decimal commas and spaced plus signs in grades mode", () => {
    const noisy = "1\t1020113\tCấu trúc dữ liệu\t3\t8,2\tB +";
    const cleaned = postProcessDutTsv(noisy, "grades");
    expect(cleaned).toBe("1\t1020113\tCấu trúc dữ liệu\t3\t8.2\tB+");
  });

  it("strips trailing registration timestamp glued to weeks cell", () => {
    const noisy = "1\t1024010.2620.23.16\tKhai phá\t3\tGV\tThứ 2: 1-3,E2.102\t22-25:29-40 11271:2026";
    const cleaned = postProcessDutTsv(noisy, "schedule");
    expect(cleaned).toContain("\t22-25;29-40");
    expect(cleaned).not.toContain("11271:2026");
  });
});

describe("ctcGreedyDecode (VieSVTR v7)", () => {
  it("collapses repeated tokens, drops blanks, and decodes Vietnamese characters", () => {
    const vocabSize = Array.from(VIETOCR_VOCAB).length + 1;
    const idxOf = (ch: string) => Array.from(VIETOCR_VOCAB).indexOf(ch) + 1;
    const targetSeq = [
      idxOf("X"),
      idxOf("X"),
      0, // blank
      idxOf("ử"),
      0,
      idxOf(" "),
      idxOf("l"),
      idxOf("ý"),
    ];
    const logits = new Float32Array(targetSeq.length * vocabSize).fill(-5);
    targetSeq.forEach((cls, t) => {
      logits[t * vocabSize + cls] = 8;
    });

    const decoded = ctcGreedyDecode(logits, targetSeq.length, vocabSize);
    expect(decoded.text).toBe("Xử lý");
    expect(decoded.confidence).toBeGreaterThan(95);
  });
});
