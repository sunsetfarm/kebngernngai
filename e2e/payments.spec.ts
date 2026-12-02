import { expect, test } from "@playwright/test";
import { signUpAndOnboard } from "./helpers";

// PNG 1x1 จริง (ผ่านการตรวจ magic bytes)
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

test("ส่งลิงก์ -> ลูกค้าเปิดดู + ส่งสลิป -> ร้านยืนยัน / บันทึกรับเงินเอง -> ชำระครบ", async ({ page, browser }) => {
  await signUpAndOnboard(page, "ร้านรับเงิน อีทูอี");

  // ใบแจ้งหนี้ 1,000 บาท (ไม่ระบุลูกค้าก็ได้)
  await page.goto("/documents/new?type=invoice");
  await page.getByLabel("ชื่อสินค้า / บริการ").fill("ค่าบริการ");
  await page.getByLabel("ราคา/หน่วย (บาท)").fill("1000");
  await page.getByRole("button", { name: /บันทึกใบแจ้งหนี้/ }).click();
  await expect(page.getByText("บันทึกเอกสารแล้ว")).toBeVisible();
  const docUrl = page.url().split("?")[0];

  // ส่งเอกสาร -> ได้ลิงก์ สถานะเป็น "ส่งแล้ว"
  await page.getByRole("button", { name: "ส่งเอกสาร (สร้างลิงก์)" }).click();
  await expect(page.getByText("เปิดลิงก์ให้ลูกค้าแล้ว")).toBeVisible();
  await expect(page.getByText("ส่งแล้ว").first()).toBeVisible();
  const publicUrl = await page.getByLabel("ลิงก์สำหรับลูกค้า").inputValue();
  expect(publicUrl).toMatch(/\/p\/[0-9a-f]{48}$/);
  const publicPath = new URL(publicUrl).pathname;

  // ลูกค้า (ไม่ได้ login) เปิดลิงก์ และส่งสลิป 400 บาท
  const customer = await browser.newContext({ baseURL: new URL(page.url()).origin, viewport: { width: 360, height: 780 } });
  const cp = await customer.newPage();
  await cp.goto(publicPath);
  await expect(cp.getByRole("heading", { name: /ใบแจ้งหนี้/ })).toBeVisible();
  await expect(cp.getByText("฿1,000.00").first()).toBeVisible();
  await expect(cp.getByRole("img", { name: "QR พร้อมเพย์สำหรับสแกนจ่าย" })).toBeVisible();
  expect(await cp.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);

  // ไม่แนบไฟล์ -> error
  await cp.getByRole("button", { name: "ส่งสลิป" }).click();
  await expect(cp.getByText(/แนบรูปสลิป/)).toBeVisible();

  await cp.getByLabel("ยอดที่โอน (บาท)").fill("400");
  await cp.locator("#slip").setInputFiles({ name: "slip.png", mimeType: "image/png", buffer: PNG });
  await cp.getByRole("button", { name: "ส่งสลิป" }).click();
  await expect(cp.getByText("ส่งสลิปเรียบร้อย")).toBeVisible();

  // ร้าน: สถานะเป็น "ลูกค้าเปิดดูแล้ว" + มีสลิปรอตรวจ
  await page.goto(docUrl);
  await expect(page.getByText(/ลูกค้าเปิดดูครั้งแรกเมื่อ/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "สลิปรอตรวจ (1)" })).toBeVisible();
  await expect(page.getByRole("link", { name: "ดูสลิป" })).toBeVisible();
  await page.getByRole("button", { name: "ยืนยันรับเงินแล้ว" }).click();
  await expect(page.getByText("ยืนยันรับเงินแล้ว").first()).toBeVisible();
  await expect(page.getByText("จ่ายบางส่วน").first()).toBeVisible();

  // ลูกค้าเห็นยอดค้าง 600
  await cp.reload();
  await expect(cp.getByText("฿600.00").first()).toBeVisible();

  // บันทึกรับเงินสดส่วนที่เหลือ: ใส่เกินยอดค้าง -> error
  await page.getByText("บันทึกรับเงินเอง").click();
  await page.getByLabel("ยอดที่ได้รับ (บาท)").fill("700");
  await page.getByRole("button", { name: "บันทึกรับเงิน" }).click();
  await expect(page.getByText(/ยอดเกินยอดค้างชำระ/)).toBeVisible();
  await page.getByLabel("ยอดที่ได้รับ (บาท)").fill("600");
  await page.getByLabel("ช่องทาง").selectOption("cash");
  await page.getByRole("button", { name: "บันทึกรับเงิน" }).click();
  await expect(page.getByText("บันทึกรับเงินแล้ว")).toBeVisible();
  await expect(page.getByText("จ่ายแล้ว").first()).toBeVisible();

  // audit trail
  await page.getByText("ประวัติเอกสาร").click();
  await expect(page.getByText("ลูกค้าส่งสลิป ฿400.00")).toBeVisible();
  await expect(page.getByText("คุณบันทึกรับเงิน ฿600.00")).toBeVisible();

  // ลูกค้าเห็นว่าชำระครบแล้ว และไม่มีฟอร์มส่งสลิป
  await cp.reload();
  await expect(cp.getByText("ชำระครบแล้ว ขอบคุณค่ะ")).toBeVisible();
  await expect(cp.getByRole("button", { name: "ส่งสลิป" })).toHaveCount(0);

  // ปิดลิงก์ -> ลูกค้าเปิดไม่ได้
  await page.getByRole("button", { name: "ปิดลิงก์นี้" }).click();
  await expect(page.getByText("ปิดลิงก์แล้ว")).toBeVisible();
  // หน้าสตรีมด้วย Suspense จึงอาจได้ HTTP 200 แต่เนื้อหาเป็นหน้าไม่พบ (มี noindex)
  await cp.goto(publicPath);
  await expect(cp.getByRole("heading", { name: "ไม่พบหน้านี้" })).toBeVisible();
  await expect(cp.getByText("ค่าบริการ")).toHaveCount(0);
  await customer.close();
});

test("ลิงก์ที่ไม่มีอยู่ หรือรูปแบบผิด = หน้าไม่พบ", async ({ page }) => {
  for (const path of [`/p/${"a".repeat(48)}`, "/p/not-a-token"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "ไม่พบหน้านี้" })).toBeVisible();
  }
  const pdf = await page.request.get(`/p/${"a".repeat(48)}/pdf`);
  expect(pdf.status()).toBe(404);
});
