import { expect, test } from "@playwright/test";
import { signUpAndOnboard } from "./helpers";

test("ลูกค้า + ใบเสนอราคา -> ใบแจ้งหนี้ (หัก ณ ที่จ่าย 3%) + PDF + ทำสำเนา", async ({ page }) => {
  await signUpAndOnboard(page, "สตูดิโอ อีทูอี");

  // เพิ่มลูกค้า
  await page.getByRole("link", { name: "ลูกค้า" }).click();
  await page.getByRole("link", { name: "เพิ่ม" }).click();
  await page.getByRole("button", { name: "บันทึก" }).click();
  await expect(page.getByText("กรุณากรอกชื่อลูกค้า")).toBeVisible();
  await page.getByLabel("ชื่อลูกค้า").fill("บริษัท ทดสอบ จำกัด");
  await page.getByLabel("LINE ID").fill("test.co");
  await page.getByRole("button", { name: "บันทึก" }).click();
  await expect(page.getByRole("heading", { name: "บริษัท ทดสอบ จำกัด" })).toBeVisible();

  // ค้นหาลูกค้า
  await page.getByRole("link", { name: "ลูกค้า" }).first().click();
  await page.getByLabel("ค้นหาลูกค้า").fill("test.co");
  await page.getByLabel("ค้นหาลูกค้า").press("Enter");
  await expect(page.getByRole("link", { name: /บริษัท ทดสอบ จำกัด/ })).toBeVisible();
  await page.getByRole("link", { name: /บริษัท ทดสอบ จำกัด/ }).click();

  // สร้างใบเสนอราคาจากหน้าลูกค้า (เริ่มเป็นใบแจ้งหนี้ แล้วเปลี่ยนเป็นใบเสนอราคา)
  await page.getByRole("link", { name: "สร้างใบแจ้งหนี้ให้ลูกค้านี้" }).click();
  await page.getByText("ใบเสนอราคา", { exact: true }).click();
  await expect(page.getByLabel("ลูกค้า", { exact: true })).toHaveValue(/.+/);

  // บันทึกโดยไม่กรอกรายการ -> error
  await page.getByRole("button", { name: /บันทึกใบเสนอราคา/ }).click();
  await expect(page.getByText("กรุณากรอกชื่อรายการ")).toBeVisible();

  await page.getByLabel("ชื่อสินค้า / บริการ").fill("ออกแบบโลโก้");
  await page.getByLabel("ราคา/หน่วย (บาท)").fill("8000");
  await page.getByRole("checkbox", { name: /เก็บเป็นรายการใช้บ่อย/ }).check();
  await page.getByRole("button", { name: "เพิ่มรายการ" }).click();
  await page.getByLabel("ชื่อสินค้า / บริการ").nth(1).fill("ปรับแก้เพิ่ม");
  await page.getByLabel("จำนวน").nth(1).fill("2");
  await page.getByLabel("ราคา/หน่วย (บาท)").nth(1).fill("1000");
  await page.getByLabel("หัก ณ ที่จ่าย").selectOption("300");

  // ยอดสด: 10,000 - 3% = 9,700
  await expect(page.getByText("ยอดสุทธิที่ต้องโอน")).toBeVisible();
  await expect(page.getByText("฿9,700.00")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 360)).toBe(true);

  await page.getByRole("button", { name: /บันทึกใบเสนอราคา/ }).click();
  await expect(page.getByText("บันทึกเอกสารแล้ว")).toBeVisible();
  const year = new Date().getFullYear() + 543;
  await expect(page.getByRole("heading", { name: `QT-${year}-0001` })).toBeVisible();

  // แปลงเป็นใบแจ้งหนี้
  await page.getByRole("button", { name: "สร้างใบแจ้งหนี้จากเอกสารนี้" }).click();
  await expect(page.getByRole("heading", { name: `INV-${year}-0001` })).toBeVisible();
  await expect(page.getByText(`QT-${year}-0001`).first()).toBeVisible(); // อ้างอิงเอกสารต้นทาง
  await expect(page.getByText("฿9,700.00").first()).toBeVisible();
  await expect(page.getByRole("img", { name: "QR พร้อมเพย์สำหรับสแกนจ่าย" })).toBeVisible();

  // PDF
  const pdfHref = await page.getByRole("link", { name: "ดาวน์โหลด PDF" }).getAttribute("href");
  const pdf = await page.request.get(pdfHref!);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");

  // ทำสำเนา -> เลขถัดไป
  await page.getByRole("button", { name: "ทำสำเนา" }).click();
  await expect(page.getByRole("heading", { name: `INV-${year}-0002` })).toBeVisible();

  // แก้ไข: เปลี่ยนราคา แล้วยอดเปลี่ยน
  await page.getByRole("link", { name: "แก้ไข" }).click();
  await page.getByLabel("ราคา/หน่วย (บาท)").first().fill("9000");
  await page.getByRole("button", { name: "บันทึกการแก้ไข" }).click();
  await expect(page.getByText("บันทึกการแก้ไขแล้ว")).toBeVisible();
  await expect(page.getByText("฿10,670.00").first()).toBeVisible(); // 11,000 - 3%

  // รายการใช้บ่อยถูกบันทึก
  await page.getByRole("link", { name: "ตั้งค่า" }).click();
  await page.getByRole("link", { name: "รายการใช้บ่อย" }).click();
  await expect(page.getByRole("button", { name: "ลบ ออกแบบโลโก้" })).toHaveCount(1);

  // ลบลูกค้าที่มีเอกสารไม่ได้
  await page.getByRole("link", { name: "ลูกค้า" }).click();
  await page.getByRole("link", { name: /บริษัท ทดสอบ จำกัด/ }).click();
  await page.getByRole("link", { name: "แก้ไข" }).click();
  await page.getByRole("button", { name: "ลบลูกค้า" }).click();
  await page.getByRole("button", { name: "ยืนยันลบ" }).click();
  await expect(page.getByText(/มีเอกสารอยู่ จึงลบไม่ได้/)).toBeVisible();
});

test("ผู้ใช้อื่นเปิดเอกสาร/PDF ของคนอื่นไม่ได้", async ({ browser }) => {
  const a = await browser.newPage();
  await signUpAndOnboard(a, "ร้าน A");
  await a.goto("/documents/new?type=invoice");
  await a.getByLabel("ชื่อสินค้า / บริการ").fill("ของ A");
  await a.getByLabel("ราคา/หน่วย (บาท)").fill("100");
  await a.getByRole("button", { name: /บันทึกใบแจ้งหนี้/ }).click();
  await expect(a.getByText("บันทึกเอกสารแล้ว")).toBeVisible();
  const docUrl = a.url().split("?")[0];

  const b = await browser.newPage();
  await signUpAndOnboard(b, "ร้าน B");
  await b.goto(docUrl);
  await expect(b.getByText("ไม่พบหน้านี้")).toBeVisible();
  const pdf = await b.request.get(`${docUrl}/pdf`);
  expect(pdf.status()).toBe(404);
});
