import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { effectivePlan, type SubscriptionState } from "./plan";

const COLUMNS =
  "plan, status, plan_expires_at, current_period_end, billing_interval, payment_method, cancel_at_period_end, last_payment_failed_at, stripe_customer_id, stripe_subscription_id";

/** แพ็กเกจของธุรกิจที่ login อยู่ (อ่านผ่าน RLS) */
export const getMySubscription = cache(async (): Promise<SubscriptionState | null> => {
  const supabase = await createClient();
  const { data } = await supabase.from("subscriptions").select(COLUMNS).maybeSingle();
  return (data as SubscriptionState | null) ?? null;
});

export async function getMyPlan() {
  return effectivePlan(await getMySubscription());
}

export interface Usage {
  documentsThisMonth: number;
  customers: number;
}

/** จำนวนที่ใช้ไปของเดือนนี้ (นับแบบเดียวกับ trigger ในฐานข้อมูล: เอกสารที่สร้างเดือนนี้ตามเวลาไทย) */
export async function getMyUsage(today: string): Promise<Usage> {
  const supabase = await createClient();
  const monthStart = `${today.slice(0, 7)}-01T00:00:00+07:00`;
  const [docs, customers] = await Promise.all([
    supabase.from("documents").select("id", { count: "exact", head: true }).gte("created_at", monthStart),
    supabase.from("customers").select("id", { count: "exact", head: true }),
  ]);
  return { documentsThisMonth: docs.count ?? 0, customers: customers.count ?? 0 };
}
