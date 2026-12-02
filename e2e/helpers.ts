import { expect, type Page } from "@playwright/test";

const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

/** ดึงลิงก์ magic link ล่าสุดของอีเมลนี้จาก Mailpit (กล่องอีเมลทดสอบของ Supabase ในเครื่อง) */
export async function getMagicLink(email: string): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
    const data = (await res.json()) as { messages?: { ID: string }[] };
    const id = data.messages?.[0]?.ID;
    if (id) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json()) as { HTML: string; Text: string };
      const match = /href="([^"]+\/auth\/v1\/verify[^"]+)"/.exec(msg.HTML) ?? /(http\S+\/auth\/v1\/verify\S+)/.exec(msg.Text);
      if (match) return match[1].replace(/&amp;/g, "&");
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`ไม่พบอีเมล magic link ของ ${email}`);
}

export async function signInWithMagicLink(page: Page, email: string, next = "/dashboard") {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("อีเมล").fill(email);
  await page.getByRole("button", { name: "รับลิงก์เข้าสู่ระบบ" }).click();
  await expect(page.getByRole("heading", { name: "เช็กอีเมลของคุณ" })).toBeVisible();
  const link = await getMagicLink(email);
  await page.goto(link);
}

/** สมัครผู้ใช้ใหม่และทำ onboarding ให้เสร็จ */
export async function signUpAndOnboard(page: Page, shopName = "ร้านทดสอบ") {
  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  await signInWithMagicLink(page, email);
  await expect(page).toHaveURL(/\/onboarding/);
  await page.getByLabel("ชื่อร้าน / ชื่อผู้ทำงาน").fill(shopName);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "ถัดไป" }).click();
  await page.getByText("ฟรีแลนซ์", { exact: true }).click();
  await page.getByRole("button", { name: "ถัดไป" }).click();
  await page.getByLabel("หมายเลขพร้อมเพย์").fill("0812345678");
  await page.getByRole("button", { name: "เริ่มใช้งาน" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  return email;
}

const DB_URL = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

/** รัน SQL ตรงกับฐานข้อมูลในเครื่อง (ใช้จำลองสถานะที่ปกติมาจาก Stripe webhook) */
export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const { Client } = await import("pg");
  const db = new Client({ connectionString: DB_URL });
  await db.connect();
  try {
    return (await db.query(text, params)).rows as T[];
  } finally {
    await db.end();
  }
}

export async function businessIdOf(email: string): Promise<string> {
  const rows = await sql<{ id: string }>(
    "select b.id from public.businesses b join auth.users u on u.id = b.owner_id where u.email = $1",
    [email],
  );
  return rows[0].id;
}

/** ตั้งแพ็กเกจเหมือนได้รับ webhook จาก Stripe แล้ว */
export async function setPlan(email: string, plan: "free" | "pro", opts: { days?: number; method?: "card" | "promptpay" } = {}) {
  const bizId = await businessIdOf(email);
  await sql(
    `update public.subscriptions
        set plan = $2, status = 'active', payment_method = $3,
            plan_expires_at = case when $2 = 'pro' then now() + make_interval(days => $4) else null end
      where business_id = $1`,
    [bizId, plan, opts.method ?? "card", opts.days ?? 30],
  );
}
