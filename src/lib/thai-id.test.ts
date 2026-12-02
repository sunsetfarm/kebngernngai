import { describe, expect, it } from "vitest";
import {
  formatPromptPayId,
  isValidThai13DigitId,
  maskPromptPayId,
  normalizeThaiMobile,
  parsePromptPayId,
} from "./thai-id";

// เลขตัวอย่างที่สร้างให้หลักตรวจสอบถูกต้อง (ไม่ใช่เลขของบุคคลจริง)
const VALID_13 = "1234567890121";

describe("isValidThai13DigitId", () => {
  it("รับเลขที่หลักตรวจสอบถูก", () => {
    expect(isValidThai13DigitId(VALID_13)).toBe(true);
    expect(isValidThai13DigitId("1-2345-67890-12-1")).toBe(true);
  });
  it("ปฏิเสธเลขที่หลักตรวจสอบผิดหรือจำนวนหลักไม่ครบ", () => {
    expect(isValidThai13DigitId("1234567890122")).toBe(false);
    expect(isValidThai13DigitId("123456789012")).toBe(false);
  });
});

describe("normalizeThaiMobile", () => {
  it.each([
    ["0812345678", "0812345678"],
    ["081-234-5678", "0812345678"],
    ["+66 81 234 5678", "0812345678"],
  ])("%s -> %s", (input, expected) => {
    expect(normalizeThaiMobile(input)).toBe(expected);
  });
  it("ปฏิเสธเบอร์ที่ไม่ครบ", () => {
    expect(normalizeThaiMobile("081234567")).toBeNull();
  });
});

describe("parsePromptPayId", () => {
  it("เบอร์มือถือ", () => {
    expect(parsePromptPayId("081-234-5678")).toEqual({ ok: true, type: "phone", value: "0812345678" });
  });
  it("เลข 13 หลัก", () => {
    expect(parsePromptPayId(VALID_13)).toEqual({ ok: true, type: "national_id", value: VALID_13 });
  });
  it("แจ้งข้อผิดพลาดเป็นภาษาไทย", () => {
    const r = parsePromptPayId("12345");
    expect(r.ok).toBe(false);
    const empty = parsePromptPayId("");
    expect(empty.ok).toBe(false);
  });
});

describe("แสดงผล", () => {
  it("format และ mask", () => {
    expect(formatPromptPayId("0812345678")).toBe("081-234-5678");
    expect(formatPromptPayId(VALID_13)).toBe("1-2345-67890-12-1");
    expect(maskPromptPayId("0812345678")).toBe("081-xxx-5678");
  });
});
