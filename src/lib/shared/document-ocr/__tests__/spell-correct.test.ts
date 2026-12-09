import { describe, expect, it } from "vitest";
import {
  correctVietnameseCourseName,
  correctVietnameseLecturerName,
} from "../spell-correct";
import { postProcessDutTsv } from "../post-process";

describe("3-layer algorithmic & statistical Vietnamese OCR corrector", () => {
  it("strips OCR noise tokens while preserving English/tech terms and numbers", () => {
    expect(correctVietnameseCourseName("Khai —_m phá dữ liệu Web")).toBe(
      "Khai phá dữ liệu Web",
    );
    expect(correctVietnameseCourseName("Khoa học dữ mm liệu nâng cao")).toBe(
      "Khoa học dữ liệu nâng cao",
    );
    expect(correctVietnameseCourseName("PBL 7: Dự án chuyên —¬ ngành 2")).toBe(
      "PBL 7: Dự án chuyên ngành 2",
    );
    expect(correctVietnameseCourseName("Xử - lý ảnh")).toBe("Xử lý ảnh");
  });

  it("splits glued Vietnamese syllables and fixes tone via academic bigrams", () => {
    expect(correctVietnameseCourseName("Xử lýánh")).toBe("Xử lý ảnh");
    expect(correctVietnameseCourseName("PBL 7: Dự án chuyện ngành 2")).toBe(
      "PBL 7: Dự án chuyên ngành 2",
    );
  });

  it("repairs invalid Vietnamese syllables using weighted OCR visual edit distance", () => {
    expect(correctVietnameseCourseName("Khos học dữ liệu nâng cao")).toBe(
      "Khoa học dữ liệu nâng cao",
    );
  });

  it("preserves English/tech terms and special course formats untouched", () => {
    expect(correctVietnameseCourseName("Lập trình .NET")).toBe("Lập trình .NET");
    expect(correctVietnameseCourseName("Tiếng Nhật 7 (CNTT)")).toBe(
      "Tiếng Nhật 7 (CNTT)",
    );
    expect(correctVietnameseCourseName("Lập trình Python")).toBe(
      "Lập trình Python",
    );
  });

  it("cleans lecturer names conservatively without corrupting rare given names", () => {
    expect(correctVietnameseLecturerName("Huỳnh s- Hữu Hưng")).toBe(
      "Huỳnh Hữu Hưng",
    );
    expect(correctVietnameseLecturerName("Trương Ngọc Châu `")).toBe(
      "Trương Ngọc Châu",
    );
    expect(correctVietnameseLecturerName("Phạm Công . Thắng")).toBe(
      "Phạm Công Thắng",
    );
  });

  it("applies column-aware correction end-to-end inside postProcessDutTsv", () => {
    const raw =
      "1\t1024010.2620.23.16\tKhai —_m phá dữ liệu Web\t3\tTrương Ngọc Châu `\tThứ 2: 1-3,E2.102\t22-25:29-40\n" +
      "2\t1020373.2620.23.15Xử lýánh\t3\tHuỳnh s- Hữu Hưng\tThứ 2: 6-8,E2.301\t22-25:29-40\n" +
      "3\t1023960.2620.23.16\tKhos học dữ mm liệu nâng cao\t3\tTrương Ngọc Châu\tThứ 3: 6-8,E2.301\t22-25;29-40\n" +
      "5\t1024020.2620.23.16\tPBL 7: Dự án chuyện ngành 2\t3\tPhạm Công . Thắng\tThứ 5: 6-8,C1.202\t22-25;29-40";

    const cleaned = postProcessDutTsv(raw, "schedule");
    expect(cleaned).toBe(
      "1\t1024010.2620.23.16\tKhai phá dữ liệu Web\t3\tTrương Ngọc Châu\tThứ 2: 1-3,E2.102\t22-25;29-40\n" +
        "2\t1020373.2620.23.15\tXử lý ảnh\t3\tHuỳnh Hữu Hưng\tThứ 2: 6-8,E2.301\t22-25;29-40\n" +
        "3\t1023960.2620.23.16\tKhoa học dữ liệu nâng cao\t3\tTrương Ngọc Châu\tThứ 3: 6-8,E2.301\t22-25;29-40\n" +
        "5\t1024020.2620.23.16\tPBL 7: Dự án chuyên ngành 2\t3\tPhạm Công Thắng\tThứ 5: 6-8,C1.202\t22-25;29-40",
    );
  });
});
