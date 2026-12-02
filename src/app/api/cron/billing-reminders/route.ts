import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyOwner } from "@/lib/email/notify";
import { expiredEmail, expiringEmail, expiryReminderFor } from "@/lib/email/templates";
import { publicEnv } from "@/lib/env";

/**
 * Vercel Cron เรียกวันละครั้ง (ดู vercel.json): อีเมลเตือน Pro ใกล้หมดอายุ 7 วัน / 1 วัน และแจ้งเมื่อหมดอายุ
 * Vercel ส่ง header Authorization: Bearer <CRON_SECRET>
 */
function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  const got = req.headers.get("authorization") ?? "";
  if (!secret) return false;
  const want = `Bearer ${secret}`;
  return got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) return new NextResponse("unauthorized", { status: 401 });
  const admin = createAdminClient();
  const now = new Date();
  const from = new Date(now.getTime() - 2 * 86_400_000).toISOString();
  const to = new Date(now.getTime() + 8 * 86_400_000).toISOString();
  const { data, error } = await admin
    .from("subscriptions")
    .select("business_id, plan, status, plan_expires_at, payment_method, cancel_at_period_end")
    .eq("plan", "pro")
    .gte("plan_expires_at", from)
    .lte("plan_expires_at", to);
  if (error) return new NextResponse("query failed", { status: 500 });

  const url = `${publicEnv.siteUrl()}/settings/billing`;
  let sent = 0;
  for (const sub of data ?? []) {
    const r = expiryReminderFor(sub, now);
    if (!r) continue;
    const ok = await notifyOwner(
      sub.business_id,
      (businessName) =>
        r.kind === "expired"
          ? expiredEmail({ businessName, url })
          : expiringEmail({ businessName, days: r.days, expiresAt: sub.plan_expires_at!, renewManually: sub.payment_method === "promptpay", url }),
      // ครั้งเดียวต่อรอบหมดอายุ
      { kind: r.kind, ref: sub.plan_expires_at! },
    );
    if (ok) sent++;
  }
  return NextResponse.json({ checked: data?.length ?? 0, sent });
}
