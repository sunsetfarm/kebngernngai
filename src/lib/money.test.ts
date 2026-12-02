import { describe, expect, it } from "vitest";
import { formatBaht, formatSatang, parseBahtToSatang } from "./money";

describe("formatBaht", () => {
  it.each([
    [0, "฿0.00"],
    [5, "฿0.05"],
    [125000, "฿1,250.00"],
    [123456789, "฿1,234,567.89"],
    [-1050, "-฿10.50"],
  ])("%i สตางค์ -> %s", (satang, expected) => {
    expect(formatBaht(satang)).toBe(expected);
  });

  it("ไม่รับค่าที่ไม่ใช่จำนวนเต็ม", () => {
    expect(() => formatSatang(1.5)).toThrow();
  });
});

describe("parseBahtToSatang", () => {
  it.each([
    ["1250", 125000],
    ["1,250.5", 125050],
    ["฿99.99", 9999],
    ["0.1", 10],
    [" 12 ", 1200],
    ["100บาท", 10000],
  ])("%s -> %i", (input, expected) => {
    expect(parseBahtToSatang(input)).toBe(expected);
  });

  it("ไม่ใช้ float: 0.1 + 0.2 ต้องได้ 30 สตางค์พอดี", () => {
    expect(parseBahtToSatang("0.1")! + parseBahtToSatang("0.2")!).toBe(30);
  });

  it.each(["", "abc", "1.234", "1.2.3", "--1"])("ปฏิเสธ %s", (input) => {
    expect(parseBahtToSatang(input)).toBeNull();
  });
});
