import { describe, expect, it } from "vitest";
import { buildPromptPayPayload, crc16ccitt, parseEmvTags } from "./promptpay";

function assertValidCrc(payload: string) {
  const body = payload.slice(0, -4);
  expect(body.endsWith("6304")).toBe(true);
  expect(payload.slice(-4)).toBe(crc16ccitt(body));
}

describe("buildPromptPayPayload", () => {
  it("เบอร์มือถือ ไม่ระบุยอด = QR แบบ static", () => {
    const payload = buildPromptPayPayload("081-234-5678");
    const tags = parseEmvTags(payload);
    expect(tags["00"]).toBe("01");
    expect(tags["01"]).toBe("11");
    expect(tags["53"]).toBe("764");
    expect(tags["58"]).toBe("TH");
    expect(tags["54"]).toBeUndefined();
    // เบอร์ 0812345678 -> 0066812345678
    expect(tags["29"]).toContain("0066812345678");
    assertValidCrc(payload);
  });

  it("ระบุยอดเป็นสตางค์ แล้วได้ยอดเป็นบาท 2 ตำแหน่ง", () => {
    const payload = buildPromptPayPayload("0812345678", 125050);
    const tags = parseEmvTags(payload);
    expect(tags["01"]).toBe("12");
    expect(tags["54"]).toBe("1250.50");
    assertValidCrc(payload);
  });

  it("เลข 13 หลัก", () => {
    const payload = buildPromptPayPayload("1234567890121", 100);
    expect(parseEmvTags(payload)["29"]).toContain("1234567890121");
    assertValidCrc(payload);
  });

  it("ปฏิเสธหมายเลขผิดและยอดที่ไม่ถูกต้อง", () => {
    expect(() => buildPromptPayPayload("12345")).toThrow();
    expect(() => buildPromptPayPayload("0812345678", 0)).toThrow();
    expect(() => buildPromptPayPayload("0812345678", 10.5)).toThrow();
  });
});
