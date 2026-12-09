import { describe, expect, it } from "vitest";
import {
  parseScheduleString,
  parseScheduleText,
  parseWeeksString,
} from "../parser";
import { SCHEDULE_SAMPLE_DATA } from "../constants";

describe("parseWeeksString", () => {
  it("parses ranges and comma/semicolon lists", () => {
    expect(parseWeeksString("1-4")).toEqual([1, 2, 3, 4]);
    expect(parseWeeksString("1-3, 5-6; 10")).toEqual([1, 2, 3, 5, 6, 10]);
    expect(parseWeeksString("")).toEqual([]);
  });
});

describe("parseScheduleString", () => {
  it("parses standard slots, multiple slots, rooms with spaces, Sunday, and evening periods", () => {
    expect(parseScheduleString("Thứ 2: 3-4,E2.404")).toEqual([
      { day: 2, startPeriod: 3, endPeriod: 4, room: "E2.404" },
    ]);

    expect(
      parseScheduleString("Thứ 4: 6-8, Khu C; Chủ nhật: 11-12, Sân vận động"),
    ).toEqual([
      { day: 4, startPeriod: 6, endPeriod: 8, room: "Khu C" },
      { day: 8, startPeriod: 11, endPeriod: 12, room: "Sân vận động" },
    ]);

    expect(parseScheduleString("CN: 1-2,Online")).toEqual([
      { day: 8, startPeriod: 1, endPeriod: 2, room: "Online" },
    ]);
  });
});

describe("parseScheduleText", () => {
  it("parses standard multi-line DUT sample data including weeks and status", () => {
    const result = parseScheduleText(SCHEDULE_SAMPLE_DATA);
    expect(result.warnings).toEqual([]);
    expect(result.courses).toHaveLength(5);
    expect(result.courses[0].name).toBe("Kiểm thử phần mềm");
    expect(result.courses[0].credits).toBe(2);
    expect(result.courses[0].weeksRaw).toBe("1-16");
    expect(result.courses[0].weeks).toHaveLength(16);
    expect(result.courses[0].status).toBe("ĐK thành công");
    expect(result.courses[2].schedules).toHaveLength(2);
  });

  it("does not drop the first course when header is omitted and handles Windows CRLF", () => {
    const noHeader =
      "1\t1020413.2610.23.16\tKiểm thử phần mềm\t2\tVõ Đức Hoàng\tThứ 2: 3-4,E2.404\t1-16\r\n" +
      "2\t1020503.2610.23.12\tAn toàn mạng\t3\tNguyễn A\tThứ 3: 1-3,F106\t1-16";

    const result = parseScheduleText(noHeader);
    expect(result.courses).toHaveLength(2);
    expect(result.courses[0].code).toBe("1020413.2610.23.16");
    expect(result.courses[0].name).toBe("Kiểm thử phần mềm");
    expect(result.courses[1].name).toBe("An toàn mạng");
  });

  it("supports rows without leading TT column", () => {
    const withoutTt =
      "1020413.2610.23.16\tKiểm thử phần mềm\t2\tVõ Đức Hoàng\tThứ 2: 3-4,E2.404\t1-16";
    const result = parseScheduleText(withoutTt);
    expect(result.courses).toHaveLength(1);
    expect(result.courses[0].code).toBe("1020413.2610.23.16");
    expect(result.courses[0].name).toBe("Kiểm thử phần mềm");
  });

  it("recovers schedule and weeks even when OCR inserts an extra tab inside lecturer name", () => {
    const shifted =
      "4.\t1023980.2620.23.15\tXử lý ngôn ngữ tự nhiên\t3\tĐặng\tNgọc Nguyên Thịnh\tThứ 5: 3-5,H305\t22-25;29-40\tĐK thành công";
    const result = parseScheduleText(shifted);
    expect(result.warnings).toEqual([]);
    expect(result.courses).toHaveLength(1);
    expect(result.courses[0].lecturer).toBe("Đặng Ngọc Nguyên Thịnh");
    expect(result.courses[0].schedules).toEqual([
      { day: 5, startPeriod: 3, endPeriod: 5, room: "H305" },
    ]);
    expect(result.courses[0].weeksRaw).toBe("22-25;29-40");
  });

  it("returns warning when input has no valid DUT course codes", () => {
    const result = parseScheduleText("dữ liệu rác không hợp lệ");
    expect(result.courses).toHaveLength(0);
    expect(result.warnings.length).toBeGreaterThan(0);
  });
});
