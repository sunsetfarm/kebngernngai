/**
 * สร้างภาพหน้าจอตัวอย่างสำหรับ landing page (ไม่ได้รันใน test ปกติ)
 *   SCREENSHOTS=1 npx playwright test e2e/screenshots.spec.ts
 *   แล้วแปลงเป็น .webp กว้าง 720px (เช่นด้วย sharp) และลบไฟล์ .png
 * ข้อมูลเป็นข้อมูลสมมติทั้งหมด และ QR ถูกเบลอไว้ (กันคนสแกนจ่ายจริง)
 */
import { expect, test } from "@playwright/test";
import { businessIdOf, setPlan, signUpAndOnboard, sql } from "./helpers";

test.skip(!process.env.SCREENSHOTS, "ตั้ง SCREENSHOTS=1 เพื่อสร้างภาพ");

const BLUR_QR = `[aria-label="QR พร้อมเพย์สำหรับสแกนจ่าย"], svg[role="img"] { filter: blur(6px); }`;

test("ภาพหน้าจอ landing", async ({ page }) => {
  test.setTimeout(120_000);
  const email = await signUpAndOnboard(page, "ร้านขนมบ้านมะลิ");
  await setPlan(email, "pro", { days: 300, method: "card" });
  const biz = await businessIdOf(email);

  const customers = ["คุณสมใจ ใจดี", "คุณมานะ รักงาน", "บริษัท ดีไซน์ดี จำกัด", "คุณปิยะ"];
  const ids: string[] = [];
  for (const name of customers) {
    const [row] = await sql<{ id: string }>("insert into public.customers (business_id, name) values ($1, $2) returning id", [biz, name]);
    ids.push(row.id);
  }
  // ใบแจ้งหนี้: [ลูกค้า, ยอดบาท, วันออก(วันก่อน), ครบกำหนด(วันก่อน, ติดลบ=อนาคต), จ่ายแล้วบาท, สถานะ]
  const invoices: [number, number, number, number, number, string][] = [
    [0, 1850, 20, 6, 0, "viewed"],
    [1, 3200, 12, -2, 1200, "partially_paid"],
    [2, 15000, 30, 10, 0, "sent"],
    [3, 990, 3, -4, 0, "sent"],
  ];
  let n = 1;
  for (const [c, baht, issued, due, paid, status] of invoices) {
    const satang = baht * 100;
    const [doc] = await sql<{ id: string }>(
      `insert into public.documents (business_id, customer_id, type, status, number, issue_date, due_date, subtotal_satang, total_satang, public_enabled, sent_at, viewed_at)
       values ($1, $2, 'invoice', 'draft', $3, current_date - $4::int, current_date - $5::int, $6, $6, true, now(), case when $7 = 'viewed' then now() end) returning id`,
      [biz, ids[c], `INV-2569-${String(n++).padStart(4, "0")}`, issued, due, satang, status],
    );
    await sql(
      `insert into public.document_items (document_id, business_id, position, name, quantity, unit, unit_price_satang, amount_satang)
       values ($1, $2, 0, 'บราวนี่กล่องใหญ่', 1, 'กล่อง', $3, $3)`,
      [doc.id, biz, satang],
    );
    await sql("update public.documents set status = $2 where id = $1", [doc.id, status === "partially_paid" ? "sent" : status]);
    if (paid) {
      await sql(
        "insert into public.payments (document_id, business_id, amount_satang, method, paid_at, confirmed_at) values ($1, $2, $3, 'transfer', now(), now())",
        [doc.id, biz, paid * 100],
      );
    }
  }
  // รายรับย้อนหลังสำหรับกราฟ
  const history = [8200, 11400, 9600, 14300, 12900];
  for (let i = 0; i < history.length; i++) {
    const [doc] = await sql<{ id: string }>(
      `insert into public.documents (business_id, customer_id, type, status, number, issue_date, subtotal_satang, total_satang)
       values ($1, $2, 'invoice', 'sent', $3, current_date - ($4::int * 30), $5, $5) returning id`,
      [biz, ids[i % ids.length], `INV-2569-${String(n++).padStart(4, "0")}`, history.length - i, history[i] * 100],
    );
    await sql(
      `insert into public.payments (document_id, business_id, amount_satang, method, paid_at, confirmed_at)
       values ($1, $2, $3, 'promptpay', now() - make_interval(days => $4::int * 30), now())`,
      [doc.id, biz, history[i] * 100, history.length - i],
    );
  }

  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "ใครยังไม่จ่าย" })).toBeVisible();
  await page.screenshot({ path: "public/screens/dashboard.png", clip: { x: 0, y: 56, width: 360, height: 720 } });

  const [first] = await sql<{ id: string; public_token: string }>(
    "select id, public_token from public.documents where business_id = $1 and number = 'INV-2569-0001'",
    [biz],
  );
  await page.goto(`/documents/${first.id}/remind`);
  await page.getByText("สุภาพ", { exact: true }).click();
  await page.screenshot({ path: "public/screens/reminder.png", clip: { x: 0, y: 56, width: 360, height: 720 } });

  const customer = await page.context().browser()!.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2 });
  const cp = await customer.newPage();
  await cp.goto(new URL(`/p/${first.public_token}`, page.url()).toString());
  await cp.addStyleTag({ content: BLUR_QR });
  await expect(cp.getByText("ยอดที่ต้องชำระ")).toBeVisible();
  await cp.screenshot({ path: "public/screens/customer.png", clip: { x: 0, y: 0, width: 360, height: 720 } });
  await customer.close();
});
