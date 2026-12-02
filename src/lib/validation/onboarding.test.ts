import { describe, expect, it } from "vitest";
import { fieldErrors, onboardingSchema, validateLogo } from "./onboarding";

const base = {
  name: "ร้านขนมแม่เอ",
  acceptTerms: true as const,
  kind: "seller" as const,
  promptpayId: "081-234-5678",
  address: "",
  taxId: "",
};

describe("onboardingSchema", () => {
  it("ผ่านเมื่อข้อมูลครบ และแปลงค่าว่างเป็น null", () => {
    const r = onboardingSchema.parse(base);
    expect(r.promptpayId).toEqual({ ok: true, type: "phone", value: "0812345678" });
    expect(r.address).toBeNull();
    expect(r.taxId).toBeNull();
  });

  it("แจ้งข้อผิดพลาดภาษาไทยรายช่อง", () => {
    const r = onboardingSchema.safeParse({ ...base, name: " ", acceptTerms: false, promptpayId: "123", taxId: "1111111111111" });
    expect(r.success).toBe(false);
    if (!r.success) {
      const errors = fieldErrors(r.error);
      expect(errors.name).toContain("กรุณากรอก");
      expect(errors.acceptTerms).toBeDefined();
      expect(errors.promptpayId).toBeDefined();
      expect(errors.taxId).toContain("ไม่ถูกต้อง");
    }
  });

  it("ปฏิเสธประเภทที่ไม่รู้จัก", () => {
    expect(onboardingSchema.safeParse({ ...base, kind: "company" }).success).toBe(false);
  });
});

describe("validateLogo", () => {
  it("รับ png ขนาดเล็ก", () => {
    expect(validateLogo({ size: 1000, type: "image/png" })).toBeNull();
  });
  it("ปฏิเสธ svg และไฟล์ใหญ่", () => {
    expect(validateLogo({ size: 1000, type: "image/svg+xml" })).not.toBeNull();
    expect(validateLogo({ size: 3 * 1024 * 1024, type: "image/png" })).not.toBeNull();
  });
});
