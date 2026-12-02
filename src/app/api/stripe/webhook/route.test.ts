import Stripe from "stripe";
import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it } from "vitest";

const SECRET = "whsec_test_dummy";

beforeAll(() => {
  process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
  process.env.STRIPE_WEBHOOK_SECRET = SECRET;
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:1";
  process.env.SUPABASE_SECRET_KEY = "dummy";
});

function req(body: string, signature?: string) {
  return new NextRequest("http://localhost/api/stripe/webhook", {
    method: "POST",
    body,
    headers: signature ? { "stripe-signature": signature } : {},
  });
}

describe("POST /api/stripe/webhook", () => {
  it("ไม่มี signature = 400", async () => {
    const { POST } = await import("./route");
    expect((await POST(req("{}"))).status).toBe(400);
  });

  it("signature ปลอม = 400", async () => {
    const { POST } = await import("./route");
    const res = await POST(req(JSON.stringify({ id: "evt_1", type: "invoice.paid" }), "t=1,v1=deadbeef"));
    expect(res.status).toBe(400);
  });

  it("signature ถูกต้องแต่ข้อมูลถูกแก้ระหว่างทาง = 400", async () => {
    const { POST } = await import("./route");
    const payload = JSON.stringify({ id: "evt_2", object: "event", type: "charge.refunded", data: { object: {} } });
    const header = new Stripe("sk_test_dummy").webhooks.generateTestHeaderString({ payload, secret: SECRET });
    const res = await POST(req(payload.replace("evt_2", "evt_3"), header));
    expect(res.status).toBe(400);
  });

  it("signature ถูกต้อง + event ที่ไม่ได้ใช้ = 200 ignored", async () => {
    const { POST } = await import("./route");
    const payload = JSON.stringify({ id: "evt_4", object: "event", type: "charge.refunded", data: { object: {} } });
    const header = new Stripe("sk_test_dummy").webhooks.generateTestHeaderString({ payload, secret: SECRET });
    const res = await POST(req(payload, header));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ result: "ignored" });
  });

  it("ปฏิเสธ live key ช่วงพัฒนา", async () => {
    const { assertStripeKeyAllowed } = await import("@/lib/billing/keys");
    expect(() => assertStripeKeyAllowed("sk_live_abc", false)).toThrow();
  });
});
