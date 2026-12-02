"use server";

import { redirect } from "next/navigation";
import { requireOnboardedBusiness } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe, isBillingConfigured } from "@/lib/billing/stripe";
import { getMySubscription } from "@/lib/billing/subscription";
import { effectivePlanId } from "@/lib/billing/plan";
import { CHECKOUT_OPTIONS, isCheckoutOption } from "@/lib/billing/options";
import { publicEnv } from "@/lib/env";
import { formString } from "@/lib/validation/common";
import { APP_NAME } from "@/config/app";

async function ensureStripeCustomer(businessId: string, businessName: string, email: string | null, existing: string | null | undefined) {
  if (existing) return existing;
  const customer = await getStripe().customers.create({
    name: businessName,
    email: email ?? undefined,
    metadata: { business_id: businessId },
  });
  // stripe_customer_id เขียนได้เฉพาะ service role (ผู้ใช้แก้ตาราง subscriptions ไม่ได้)
  await createAdminClient().from("subscriptions").update({ stripe_customer_id: customer.id }).eq("business_id", businessId);
  return customer.id;
}

/** เริ่มจ่ายค่า Pro ผ่าน Stripe Checkout (หน้าเว็บของ Stripe) */
export async function startCheckout(fd: FormData) {
  const { user, business } = await requireOnboardedBusiness();
  if (!isBillingConfigured()) redirect("/settings/billing?error=not_configured");
  const option = formString(fd, "option");
  if (!isCheckoutOption(option)) redirect("/settings/billing");
  const opt = CHECKOUT_OPTIONS[option];

  const sub = await getMySubscription();
  const hasCardSub = !!sub?.stripe_subscription_id && ["active", "trialing", "past_due"].includes(sub.status);
  // มีบัตรที่ต่ออายุอัตโนมัติอยู่แล้ว ให้จัดการผ่าน Customer Portal แทน (กันจ่ายซ้ำ)
  if (hasCardSub) redirect("/settings/billing?error=already_subscribed");
  if (opt.method === "card" && effectivePlanId(sub) === "pro" && sub?.payment_method === "promptpay") {
    redirect("/settings/billing?error=prepaid_active");
  }

  const customerId = await ensureStripeCustomer(business.id, business.name, user.email ?? null, sub?.stripe_customer_id);
  const site = publicEnv.siteUrl();
  const productName = `${APP_NAME} Pro`;
  const metadata = { business_id: business.id, option };

  const stripe = getStripe();
  const session =
    opt.method === "card"
      ? await stripe.checkout.sessions.create({
          mode: "subscription",
          customer: customerId,
          client_reference_id: business.id,
          allowed_payment_method_types: ["card"],
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: "thb",
                unit_amount: opt.amountSatang,
                recurring: { interval: opt.interval },
                product_data: { name: `${productName} (${opt.interval === "year" ? "รายปี" : "รายเดือน"})` },
              },
            },
          ],
          metadata,
          subscription_data: { metadata },
          locale: "th",
          success_url: `${site}/settings/billing?checkout=success`,
          cancel_url: `${site}/settings/billing?checkout=cancel`,
        })
      : await stripe.checkout.sessions.create({
          mode: "payment",
          customer: customerId,
          client_reference_id: business.id,
          allowed_payment_method_types: ["promptpay"],
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: "thb",
                unit_amount: opt.amountSatang,
                product_data: { name: `${productName} 1 ปี (จ่ายล่วงหน้า)` },
              },
            },
          ],
          metadata,
          payment_intent_data: { metadata },
          // ออกใบเสร็จ/ใบแจ้งหนี้ของ Stripe ให้ผู้ใช้หลังจ่ายสำเร็จ
          invoice_creation: { enabled: true, invoice_data: { metadata } },
          locale: "th",
          success_url: `${site}/settings/billing?checkout=success`,
          cancel_url: `${site}/settings/billing?checkout=cancel`,
        });

  if (!session.url) redirect("/settings/billing?error=checkout");
  redirect(session.url);
}

/** เปิด Stripe Customer Portal: เปลี่ยนบัตร ยกเลิก ดูใบเสร็จ */
export async function openPortal() {
  await requireOnboardedBusiness();
  if (!isBillingConfigured()) redirect("/settings/billing?error=not_configured");
  const sub = await getMySubscription();
  if (!sub?.stripe_customer_id) redirect("/settings/billing");
  const portal = await getStripe().billingPortal.sessions.create({
    customer: sub.stripe_customer_id,
    return_url: `${publicEnv.siteUrl()}/settings/billing`,
    locale: "th",
  });
  redirect(portal.url);
}
