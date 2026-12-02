import { expect, test } from "@playwright/test";
import { setPlan, signUpAndOnboard } from "./helpers";

test("แดชบอร์ดบอกใครค้าง + ทวงเงิน 3 โทน + รายงานภาษี CSV/PDF", async ({ page, context }) => {
  const email = await signUpAndOnboard(page, "ร้านแดชบอร์ด");
  await expect(page.getByText("ตอนนี้ไม่มีใครค้างจ่าย")).toBeVisible();

  // ลูกค้า + ใบแจ้งหนี้ 2,000 หัก ณ ที่จ่าย 3% -> ยอดโอน 1,940
  await page.goto("/customers/new");
  await page.getByLabel("ชื่อลูกค้า").fill("สมหญิง ใจดี");
  await page.getByRole("button", { name: "บันทึก" }).click();
  await page.getByRole("link", { name: "สร้างใบแจ้งหนี้ให้ลูกค้านี้" }).click();
  await page.getByLabel("ชื่อสินค้า / บริการ").fill("ถ่ายภาพสินค้า");
  await page.getByLabel("ราคา/หน่วย (บาท)").fill("2000");
  await page.getByLabel("หัก ณ ที่จ่าย").selectOption("300");
  await page.getByRole("button", { name: /บันทึกใบแจ้งหนี้/ }).click();
  await expect(page.getByText("บันทึกเอกสารแล้ว")).toBeVisible();
  const docUrl = page.url().split("?")[0];

  // ยังเป็นร่าง -> หน้าทวงบอกว่าไม่มียอดค้าง
  await page.goto(`${docUrl}/remind`);
  await expect(page.getByText(/ไม่มียอดค้างให้ทวง/)).toBeVisible();

  await page.goto(docUrl);
  await page.getByRole("button", { name: "ส่งเอกสาร (สร้างลิงก์)" }).click();
  await expect(page.getByText("เปิดลิงก์ให้ลูกค้าแล้ว")).toBeVisible();

  // รับเงินสดบางส่วน 940
  await page.getByText("บันทึกรับเงินเอง").click();
  await page.getByLabel("ยอดที่ได้รับ (บาท)").fill("940");
  await page.getByLabel("ช่องทาง").selectOption("cash");
  await page.getByRole("button", { name: "บันทึกรับเงิน" }).click();
  await expect(page.getByText("บันทึกรับเงินแล้ว")).toBeVisible();

  // แดชบอร์ด
  await page.getByRole("link", { name: "หน้าแรก" }).click();
  await expect(page.getByRole("heading", { name: "ใครยังไม่จ่าย" })).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("link", { name: /สมหญิง ใจดี INV-/ })).toContainText("฿1,000.00");
  await expect(page.getByText("฿1,000.00").first()).toBeVisible(); // ยอดค้าง
  await expect(page.getByText("฿940.00").first()).toBeVisible(); // รับเดือนนี้
  await expect(page.getByRole("figure")).toContainText("รายรับ 6 เดือนล่าสุด");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);

  // ทวงเงิน
  await page.getByRole("link", { name: "ทวง" }).first().click();
  await expect(page.getByRole("heading", { name: "ทวงเงินอย่างสุภาพ" })).toBeVisible();
  const box = page.getByLabel("ข้อความ (แก้ไขได้ก่อนส่ง)");
  await expect(box).toHaveValue(/สวัสดีค่ะ คุณสมหญิง ใจดี/);
  await expect(box).toHaveValue(/฿1,000\.00/);
  await expect(box).toHaveValue(/\/p\/[0-9a-f]{48}/);
  await page.getByText("สุภาพ", { exact: true }).click();
  await expect(box).toHaveValue(/^เรียน คุณสมหญิง ใจดี/);
  await page.getByText("จริงจัง", { exact: true }).click();
  await expect(box).toHaveValue(/รบกวนชำระโดยเร็วที่สุด/);
  await page.getByText("ครับ", { exact: true }).click();
  await expect(box).toHaveValue(/ครับ/);
  await expect(box).not.toHaveValue(/ค่ะ/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);

  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "คัดลอกข้อความ" }).click();
  await expect(page.getByRole("button", { name: "คัดลอกแล้ว" })).toBeVisible();
  const lineHref = await page.getByRole("link", { name: "เปิด LINE" }).getAttribute("href");
  expect(lineHref).toMatch(/^https:\/\/line\.me\/R\/msg\/text\/\?/);

  // ประวัติบันทึกการคัดลอกข้อความ
  await page.goto(docUrl);
  await page.getByText("ประวัติเอกสาร").click();
  await expect(page.getByText("คุณคัดลอกข้อความทวงเงิน")).toBeVisible();

  // รายงานภาษีเป็นฟีเจอร์ Pro
  await page.goto("/reports");
  await expect(page.getByText("ใช้ได้ในแพ็กเกจ Pro")).toBeVisible();
  expect((await page.request.get("/reports/csv")).status()).toBe(403);
  await setPlan(email, "pro", { days: 30, method: "card" });

  // รายงานภาษี: 940 เงินเข้า = รายได้ก่อนหัก 969.07 หัก 29.07 (ตามสัดส่วน)
  await page.goto("/reports");
  await expect(page.getByText("เป็นเครื่องมือช่วยจดบันทึก ไม่ใช่คำแนะนำด้านภาษี และไม่ใช่ระบบ e-Tax Invoice")).toBeVisible();
  await expect(page.getByText("฿940.00").first()).toBeVisible();
  await expect(page.getByText("฿29.07").first()).toBeVisible();
  await expect(page.getByText("฿969.07").first()).toBeVisible();

  const csv = await page.request.get("/reports/csv?kind=detail");
  expect(csv.status()).toBe(200);
  const csvText = await csv.text();
  expect(csvText).toContain("สมหญิง ใจดี");
  expect(csvText).toContain("969.07");
  expect(csvText).toContain("ไม่ใช่ระบบ e-Tax Invoice");
  const monthly = await page.request.get("/reports/csv?kind=monthly");
  expect(await monthly.text()).toContain("รวม,969.07,29.07,940.00");

  const pdf = await page.request.get("/reports/pdf");
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("รายงานต้อง login", async ({ request }) => {
  const res = await request.get("/reports/csv", { maxRedirects: 0 });
  expect([302, 303, 307, 401]).toContain(res.status());
});
