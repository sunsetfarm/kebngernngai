import { describe, expect, it } from "vitest";
import { bangkokDate, bangkokMonthKey, lastMonthKeys, monthLabel } from "./months";

describe("months", () => {
  it("ใช้เวลาไทยตัดเดือน", () => {
    // 30 พ.ย. 18:00 UTC = 1 ธ.ค. 01:00 เวลาไทย
    expect(bangkokMonthKey("2026-11-30T18:00:00Z")).toBe("2026-12");
    expect(bangkokDate("2026-11-30T18:00:00Z")).toBe("2026-12-01");
  });
  it("ย้อนหลัง 6 เดือนข้ามปี", () => {
    expect(lastMonthKeys("2026-02-15", 6)).toEqual(["2025-09", "2025-10", "2025-11", "2025-12", "2026-01", "2026-02"]);
  });
  it("ชื่อเดือนไทย ปี พ.ศ.", () => {
    expect(monthLabel("2026-12")).toBe("ธ.ค.");
    expect(monthLabel("2026-01", "long")).toBe("มกราคม 2569");
  });
});
