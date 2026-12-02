import { describe, expect, it } from "vitest";
import { customerSchema } from "./customer";
import { sanitizeSearch } from "./common";

describe("customerSchema", () => {
  it("ค่าว่างกลายเป็น null", () => {
    expect(customerSchema.parse({ name: " คุณสมใจ ", phone: "", line_id: "", tax_id: "" })).toEqual({
      name: "คุณสมใจ",
      phone: null,
      line_id: null,
      email: null,
      address: null,
      tax_id: null,
      note: null,
    });
  });
  it("ตรวจชื่อ เบอร์ อีเมล เลขผู้เสียภาษี", () => {
    const r = customerSchema.safeParse({ name: "", phone: "abc", email: "x", tax_id: "123" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.path[0]).sort()).toEqual(["email", "name", "phone", "tax_id"]);
  });
  it("รับเลขผู้เสียภาษีที่มีขีด", () => {
    expect(customerSchema.parse({ name: "บริษัท", tax_id: "1-2345-67890-12-1" }).tax_id).toBe("1234567890121");
  });
});

it("sanitizeSearch ตัดอักขระพิเศษของ filter", () => {
  expect(sanitizeSearch("สมใจ,(x)%")).toBe("สมใจ  x");
});
