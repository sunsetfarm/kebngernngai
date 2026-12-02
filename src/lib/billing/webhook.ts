import "server-only";
import type Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
import { extendPrepaid } from "./plan";
import { CHECKOUT_OPTIONS, isCheckoutOption } from "./options";

/**
 * แปลง event จาก Stripe เป็นสถานะแพ็กเกจในตาราง subscriptions
 * webhook เป็นแหล่งความจริงเดียว: หน้าเว็บไม่เคยเปลี่ยน plan เอง
 */

export const HANDLED_EVENTS = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "invoice.paid",
  "invoice.payment_failed",
  "customer.subscription.updated",
  "customer.subscription.deleted",
] as const;

/** สถานะ Stripe ที่ยังให้ใช้ Pro (past_due = Stripe กำลังลองตัดบัตรซ้ำ ยังไม่ตัดสิทธิ์) */
const PRO_STATUSES = new Set(["active", "trialing", "past_due"]);

export interface BillingDeps {
  admin: SupabaseClient;
  /** ดึง subscription ล่าสุดจาก Stripe (แยกไว้เพื่อทดสอบได้) */
  retrieveSubscription: (id: string) => Promise<Stripe.Subscription>;
  now?: () => Date;
  /** แจ้งเจ้าของร้านเมื่อจ่ายไม่สำเร็จ (ส่งอีเมล) ไม่ระบุ = ไม่แจ้ง */
  onPaymentFailed?: (businessId: string) => void;
}

const iso = (unix: number) => new Date(unix * 1000).toISOString();

function idOf(v: string | { id: string } | null | undefined): string | null {
  if (!v) return null;
  return typeof v === "string" ? v : v.id;
}

async function findBusinessId(
  admin: SupabaseClient,
  hints: { metadata?: Stripe.Metadata | null; clientReferenceId?: string | null; customerId?: string | null; subscriptionId?: string | null },
): Promise<string | null> {
  const direct = hints.metadata?.business_id ?? hints.clientReferenceId;
  if (direct) {
    const { data } = await admin.from("businesses").select("id").eq("id", direct).maybeSingle();
    if (data) return data.id as string;
  }
  if (hints.subscriptionId) {
    const { data } = await admin.from("subscriptions").select("business_id").eq("stripe_subscription_id", hints.subscriptionId).maybeSingle();
    if (data) return data.business_id as string;
  }
  if (hints.customerId) {
    const { data } = await admin.from("subscriptions").select("business_id").eq("stripe_customer_id", hints.customerId).maybeSingle();
    if (data) return data.business_id as string;
  }
  return null;
}

async function update(admin: SupabaseClient, businessId: string, patch: Record<string, unknown>) {
  const { error } = await admin.from("subscriptions").update(patch).eq("business_id", businessId);
  if (error) throw new Error(`update subscriptions failed: ${error.message}`);
}

/** สถานะ subscription แบบตัดบัตร -> แถว subscriptions */
export function subscriptionPatch(sub: Stripe.Subscription): Record<string, unknown> {
  const item = sub.items.data[0];
  const periodEnd = item?.current_period_end ? iso(item.current_period_end) : null;
  const pro = PRO_STATUSES.has(sub.status);
  return {
    plan: pro ? "pro" : "free",
    status: sub.status,
    stripe_subscription_id: sub.id,
    stripe_customer_id: idOf(sub.customer),
    billing_interval: item?.price?.recurring?.interval === "year" ? "year" : "month",
    payment_method: "card",
    current_period_end: periodEnd,
    plan_expires_at: pro ? periodEnd : null,
    cancel_at_period_end: sub.cancel_at_period_end || !!sub.cancel_at,
  };
}

async function applySubscription(deps: BillingDeps, sub: Stripe.Subscription): Promise<string | null> {
  const businessId = await findBusinessId(deps.admin, {
    metadata: sub.metadata,
    customerId: idOf(sub.customer),
    subscriptionId: sub.id,
  });
  if (!businessId) return null;
  const patch = subscriptionPatch(sub);
  if (patch.plan === "pro" && sub.status !== "past_due") patch.last_payment_failed_at = null;
  await update(deps.admin, businessId, patch);
  return businessId;
}

/** จ่ายล่วงหน้าด้วยพร้อมเพย์สำเร็จ: ต่ออายุ Pro (event นี้ประมวลผลครั้งเดียวเพราะมีตาราง stripe_events) */
async function applyPrepaid(deps: BillingDeps, session: Stripe.Checkout.Session): Promise<string | null> {
  const option = session.metadata?.option;
  if (!isCheckoutOption(option) || CHECKOUT_OPTIONS[option].method !== "promptpay") return null;
  const businessId = await findBusinessId(deps.admin, {
    metadata: session.metadata,
    clientReferenceId: session.client_reference_id,
    customerId: idOf(session.customer),
  });
  if (!businessId) return null;
  const { data: current } = await deps.admin
    .from("subscriptions")
    .select("plan, plan_expires_at, stripe_subscription_id, status")
    .eq("business_id", businessId)
    .single();
  const now = deps.now?.() ?? new Date();
  const stillPro = current?.plan === "pro" && current.plan_expires_at && Date.parse(current.plan_expires_at) > now.getTime();
  const expires = extendPrepaid(stillPro ? current!.plan_expires_at : null, now, CHECKOUT_OPTIONS[option].interval);
  await update(deps.admin, businessId, {
    plan: "pro",
    status: "active",
    payment_method: "promptpay",
    billing_interval: CHECKOUT_OPTIONS[option].interval,
    plan_expires_at: expires.toISOString(),
    current_period_end: expires.toISOString(),
    cancel_at_period_end: false,
    last_payment_failed_at: null,
    stripe_customer_id: idOf(session.customer),
  });
  return businessId;
}

function invoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  return idOf(invoice.parent?.subscription_details?.subscription ?? null);
}

/** ประมวลผล event หนึ่งรายการ คืน business_id ที่เกี่ยวข้อง (ถ้ารู้) */
export async function applyStripeEvent(event: Stripe.Event, deps: BillingDeps): Promise<string | null> {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      const businessId = await findBusinessId(deps.admin, {
        metadata: session.metadata,
        clientReferenceId: session.client_reference_id,
        customerId: idOf(session.customer),
      });
      if (businessId && session.customer) {
        await update(deps.admin, businessId, { stripe_customer_id: idOf(session.customer) });
      }
      if (session.mode === "subscription" && session.subscription) {
        const sub = await deps.retrieveSubscription(idOf(session.subscription)!);
        // metadata ของ subscription อาจยังไม่มี business_id ถ้าสร้างจากที่อื่น
        if (businessId && !sub.metadata?.business_id) sub.metadata = { ...sub.metadata, business_id: businessId };
        return applySubscription(deps, sub);
      }
      // พร้อมเพย์อาจยืนยันทีหลัง (payment_status = unpaid) จะมา event async_payment_succeeded
      if (session.mode === "payment" && session.payment_status === "paid") return applyPrepaid(deps, session);
      return businessId;
    }
    case "checkout.session.async_payment_succeeded":
      return applyPrepaid(deps, event.data.object);
    case "checkout.session.async_payment_failed": {
      const session = event.data.object;
      const businessId = await findBusinessId(deps.admin, {
        metadata: session.metadata,
        clientReferenceId: session.client_reference_id,
        customerId: idOf(session.customer),
      });
      if (businessId) {
        await update(deps.admin, businessId, { last_payment_failed_at: (deps.now?.() ?? new Date()).toISOString() });
        deps.onPaymentFailed?.(businessId);
      }
      return businessId;
    }
    case "invoice.paid": {
      const subId = invoiceSubscriptionId(event.data.object);
      if (!subId) return null; // ใบแจ้งหนี้ของการจ่ายครั้งเดียว (พร้อมเพย์) จัดการใน checkout แล้ว
      return applySubscription(deps, await deps.retrieveSubscription(subId));
    }
    case "invoice.payment_failed": {
      const invoice = event.data.object;
      const subId = invoiceSubscriptionId(invoice);
      if (!subId) return null;
      const sub = await deps.retrieveSubscription(subId);
      const businessId = await applySubscription(deps, sub);
      if (businessId) {
        await update(deps.admin, businessId, { last_payment_failed_at: (deps.now?.() ?? new Date()).toISOString() });
        deps.onPaymentFailed?.(businessId);
      }
      return businessId;
    }
    case "customer.subscription.updated":
      return applySubscription(deps, event.data.object);
    case "customer.subscription.deleted": {
      const sub = event.data.object;
      const businessId = await findBusinessId(deps.admin, { metadata: sub.metadata, customerId: idOf(sub.customer), subscriptionId: sub.id });
      if (!businessId) return null;
      // กลับเป็นแพ็กเกจฟรี ไม่ลบข้อมูลใดๆ
      await update(deps.admin, businessId, {
        plan: "free",
        status: "canceled",
        stripe_subscription_id: null,
        cancel_at_period_end: false,
        plan_expires_at: (deps.now?.() ?? new Date()).toISOString(),
      });
      return businessId;
    }
    default:
      return null;
  }
}

/**
 * idempotent: จอง event id ก่อน ถ้าเคยประมวลผลแล้วข้าม ถ้าประมวลผลพลาดลบการจองทิ้งให้ Stripe ส่งซ้ำได้
 */
export async function processStripeEvent(event: Stripe.Event, deps: BillingDeps): Promise<"processed" | "duplicate" | "ignored"> {
  if (!(HANDLED_EVENTS as readonly string[]).includes(event.type)) return "ignored";
  const { error: claimError } = await deps.admin.from("stripe_events").insert({ event_id: event.id, type: event.type });
  if (claimError) {
    if (claimError.code === "23505") return "duplicate";
    throw new Error(`claim event failed: ${claimError.message}`);
  }
  try {
    const businessId = await applyStripeEvent(event, deps);
    if (businessId) await deps.admin.from("stripe_events").update({ business_id: businessId }).eq("event_id", event.id);
    return "processed";
  } catch (e) {
    await deps.admin.from("stripe_events").delete().eq("event_id", event.id);
    throw e;
  }
}
