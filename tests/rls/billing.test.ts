/**
 * เฟส 5: ขีดจำกัดแพ็กเกจฟรีในฐานข้อมูล และ webhook ของ Stripe (ใช้ event จำลอง ไม่เรียก Stripe จริง)
 */
import { Client } from "pg";
import { createClient } from "@supabase/supabase-js";
import type Stripe from "stripe";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { processStripeEvent, type BillingDeps } from "@/lib/billing/webhook";

const DB_URL = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const API_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
// อ่านจาก .env.local (ดู vitest.rls.config.mts) ค่าในเครื่องดูได้จาก `npx supabase status`
const SECRET = process.env.SUPABASE_SECRET_KEY;
if (!SECRET) throw new Error("ตั้ง SUPABASE_SECRET_KEY ใน .env.local ก่อนรัน test:rls (ดูค่าจาก npx supabase status)");

const USER_A = "aaaaaaaa-0000-4000-8000-000000000001";
const BIZ_A = "a0000000-0000-4000-8000-00000000000a";
const BIZ_B = "b0000000-0000-4000-8000-00000000000b";

let db: Client;
const admin = createClient(API_URL, SECRET, { auth: { persistSession: false } });

beforeAll(async () => {
  db = new Client({ connectionString: DB_URL });
  await db.connect();
});
afterAll(async () => {
  await db?.end();
});

async function asA<T>(fn: () => Promise<T>): Promise<T> {
  await db.query("begin");
  try {
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: USER_A, role: "authenticated" })]);
    await db.query("set local role authenticated");
    return await fn();
  } finally {
    await db.query("rollback");
  }
}

const insertDoc = (n: number) =>
  db.query(
    `insert into public.documents (business_id, type, status, number, issue_date) values ($1, 'quotation', 'draft', $2, current_date)`,
    [BIZ_A, `TEST-${n}`],
  );

describe("ขีดจำกัดแพ็กเกจฟรีในฐานข้อมูล", () => {
  it("ฟรี: สร้างเอกสารเดือนนี้ได้ไม่เกิน 10 ใบ (รวมที่มีอยู่)", async () => {
    await asA(async () => {
      const { rows } = await db.query(
        "select count(*)::int as n from public.documents where created_at >= date_trunc('month', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok'",
      );
      const existing = rows[0].n as number;
      for (let i = existing; i < 10; i++) await insertDoc(i);
      await expect(insertDoc(99)).rejects.toMatchObject({ code: "KGQ01" });
    });
  });

  it("ฟรี: ลูกค้าไม่เกิน 20 ราย", async () => {
    await asA(async () => {
      const { rows } = await db.query("select count(*)::int as n from public.customers");
      for (let i = rows[0].n as number; i < 20; i++) {
        await db.query("insert into public.customers (business_id, name) values ($1, $2)", [BIZ_A, `ลูกค้า ${i}`]);
      }
      await expect(db.query("insert into public.customers (business_id, name) values ($1, 'เกิน')", [BIZ_A])).rejects.toMatchObject({
        code: "KGQ02",
      });
    });
  });

  it("Pro ที่ยังไม่หมดอายุ: ไม่จำกัด / หมดอายุแล้ว: กลับมาจำกัด", async () => {
    await db.query("begin");
    try {
      await db.query("update public.subscriptions set plan = 'pro', plan_expires_at = now() + interval '1 day' where business_id = $1", [BIZ_A]);
      await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: USER_A, role: "authenticated" })]);
      await db.query("set local role authenticated");
      for (let i = 0; i < 12; i++) await insertDoc(i);
      await db.query("reset role");
      await db.query("update public.subscriptions set plan_expires_at = now() - interval '1 second' where business_id = $1", [BIZ_A]);
      await db.query("set local role authenticated");
      await expect(insertDoc(100)).rejects.toMatchObject({ code: "KGQ01" });
    } finally {
      await db.query("rollback");
    }
  });

  it("ผู้ใช้แก้แพ็กเกจของตัวเองไม่ได้", async () => {
    await asA(async () => {
      await expect(db.query("update public.subscriptions set plan = 'pro', plan_expires_at = now() + interval '1 year'")).rejects.toThrow();
    });
  });
});

// ---------- webhook ----------

const futureUnix = Math.floor(Date.now() / 1000) + 30 * 86400;

function fakeSubscription(over: Partial<Stripe.Subscription> = {}): Stripe.Subscription {
  return {
    id: "sub_test_1",
    object: "subscription",
    customer: "cus_test_1",
    status: "active",
    cancel_at_period_end: false,
    cancel_at: null,
    metadata: { business_id: BIZ_B },
    items: { object: "list", data: [{ current_period_end: futureUnix, price: { recurring: { interval: "month" } } }] },
    ...over,
  } as unknown as Stripe.Subscription;
}

function event<T extends Stripe.Event["type"]>(id: string, type: T, object: unknown): Stripe.Event {
  return { id, type, object: "event", data: { object } } as unknown as Stripe.Event;
}

let remoteSub: Stripe.Subscription;
const deps: BillingDeps = { admin, retrieveSubscription: async () => remoteSub };

async function subB() {
  const { data } = await admin.from("subscriptions").select("*").eq("business_id", BIZ_B).single();
  return data!;
}

describe("Stripe webhook", () => {
  beforeEach(async () => {
    await admin
      .from("subscriptions")
      .update({
        plan: "free",
        status: "active",
        plan_expires_at: null,
        current_period_end: null,
        stripe_customer_id: null,
        stripe_subscription_id: null,
        payment_method: null,
        cancel_at_period_end: false,
        last_payment_failed_at: null,
      })
      .eq("business_id", BIZ_B);
    await admin.from("stripe_events").delete().like("event_id", "evt_test_%");
    remoteSub = fakeSubscription();
  });

  afterAll(async () => {
    await admin.from("subscriptions").update({ plan: "free", plan_expires_at: null, stripe_customer_id: null, stripe_subscription_id: null }).eq("business_id", BIZ_B);
    await admin.from("stripe_events").delete().like("event_id", "evt_test_%");
  });

  it("checkout ตัดบัตรสำเร็จ -> Pro ถึงสิ้นรอบ", async () => {
    const r = await processStripeEvent(
      event("evt_test_1", "checkout.session.completed", {
        id: "cs_1",
        mode: "subscription",
        customer: "cus_test_1",
        subscription: "sub_test_1",
        client_reference_id: BIZ_B,
        metadata: { business_id: BIZ_B, option: "card_monthly" },
        payment_status: "paid",
      }),
      deps,
    );
    expect(r).toBe("processed");
    const s = await subB();
    expect(s.plan).toBe("pro");
    expect(s.payment_method).toBe("card");
    expect(s.stripe_customer_id).toBe("cus_test_1");
    expect(Date.parse(s.plan_expires_at)).toBe(futureUnix * 1000);
    const { data: isPro } = await admin.rpc("business_is_pro", { p_business: BIZ_B });
    expect(isPro).toBe(true);
  });

  it("event ซ้ำไม่ประมวลผลซ้ำ (idempotent)", async () => {
    const e = event("evt_test_dup", "checkout.session.completed", {
      id: "cs_pp",
      mode: "payment",
      customer: "cus_test_1",
      client_reference_id: BIZ_B,
      metadata: { business_id: BIZ_B, option: "promptpay_yearly" },
      payment_status: "paid",
    });
    expect(await processStripeEvent(e, deps)).toBe("processed");
    const first = (await subB()).plan_expires_at;
    expect(await processStripeEvent(e, deps)).toBe("duplicate");
    expect((await subB()).plan_expires_at).toBe(first);
  });

  it("พร้อมเพย์: จ่ายแล้วได้ 1 ปี ต่ออายุซ้ำนับต่อจากวันหมดอายุเดิม", async () => {
    const pay = (id: string) =>
      processStripeEvent(
        event(id, "checkout.session.completed", {
          id,
          mode: "payment",
          customer: "cus_test_1",
          client_reference_id: BIZ_B,
          metadata: { business_id: BIZ_B, option: "promptpay_yearly" },
          payment_status: "paid",
        }),
        deps,
      );
    await pay("evt_test_pp1");
    const s1 = await subB();
    expect(s1.payment_method).toBe("promptpay");
    const days1 = (Date.parse(s1.plan_expires_at) - Date.now()) / 86_400_000;
    expect(days1).toBeGreaterThan(364);
    await pay("evt_test_pp2");
    const days2 = (Date.parse((await subB()).plan_expires_at) - Date.now()) / 86_400_000;
    expect(days2).toBeGreaterThan(729);
  });

  it("พร้อมเพย์ที่ยังไม่ยืนยัน ไม่ให้ Pro จนกว่า async_payment_succeeded", async () => {
    const session = {
      id: "cs_async",
      mode: "payment",
      customer: "cus_test_1",
      client_reference_id: BIZ_B,
      metadata: { business_id: BIZ_B, option: "promptpay_yearly" },
      payment_status: "unpaid",
    };
    await processStripeEvent(event("evt_test_a1", "checkout.session.completed", session), deps);
    expect((await subB()).plan).toBe("free");
    await processStripeEvent(event("evt_test_a2", "checkout.session.async_payment_succeeded", { ...session, payment_status: "paid" }), deps);
    expect((await subB()).plan).toBe("pro");
  });

  it("ตัดบัตรไม่สำเร็จ -> บันทึกเวลา / ยกเลิก -> กลับเป็นฟรี (ข้อมูลไม่ถูกลบ)", async () => {
    await processStripeEvent(event("evt_test_s1", "customer.subscription.updated", fakeSubscription()), deps);
    remoteSub = fakeSubscription({ status: "past_due" });
    await processStripeEvent(
      event("evt_test_f1", "invoice.payment_failed", { id: "in_1", parent: { subscription_details: { subscription: "sub_test_1" } } }),
      deps,
    );
    let s = await subB();
    expect(s.status).toBe("past_due");
    expect(s.last_payment_failed_at).not.toBeNull();
    expect(s.plan).toBe("pro");

    remoteSub = fakeSubscription({ status: "active" });
    await processStripeEvent(
      event("evt_test_p1", "invoice.paid", { id: "in_2", parent: { subscription_details: { subscription: "sub_test_1" } } }),
      deps,
    );
    s = await subB();
    expect(s.last_payment_failed_at).toBeNull();

    const { count: docsBefore } = await admin.from("documents").select("id", { count: "exact", head: true }).eq("business_id", BIZ_B);
    await processStripeEvent(event("evt_test_d1", "customer.subscription.deleted", fakeSubscription({ status: "canceled" })), deps);
    s = await subB();
    expect(s.plan).toBe("free");
    expect(s.stripe_subscription_id).toBeNull();
    const { count: docsAfter } = await admin.from("documents").select("id", { count: "exact", head: true }).eq("business_id", BIZ_B);
    expect(docsAfter).toBe(docsBefore);
  });

  it("กดยกเลิกใน portal (cancel_at_period_end) ยังเป็น Pro ถึงสิ้นรอบ", async () => {
    await processStripeEvent(event("evt_test_c1", "customer.subscription.updated", fakeSubscription({ cancel_at_period_end: true })), deps);
    const s = await subB();
    expect(s.plan).toBe("pro");
    expect(s.cancel_at_period_end).toBe(true);
  });

  it("event ที่ไม่รู้จักถูกข้าม และไม่บันทึก", async () => {
    expect(await processStripeEvent(event("evt_test_x", "charge.refunded", {}), deps)).toBe("ignored");
  });

  it("ประมวลผลพลาด -> ปลดการจอง event ให้ Stripe ส่งซ้ำได้", async () => {
    const failing: BillingDeps = {
      admin,
      retrieveSubscription: async () => {
        throw new Error("stripe down");
      },
    };
    const e = event("evt_test_err", "invoice.paid", { id: "in_3", parent: { subscription_details: { subscription: "sub_test_1" } } });
    await expect(processStripeEvent(e, failing)).rejects.toThrow("stripe down");
    const { data } = await admin.from("stripe_events").select("event_id").eq("event_id", "evt_test_err");
    expect(data).toEqual([]);
  });
});
