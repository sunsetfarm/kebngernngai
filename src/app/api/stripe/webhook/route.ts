import { after, NextResponse, type NextRequest } from "next/server";
import { notifyOwner } from "@/lib/email/notify";
import { paymentFailedEmail } from "@/lib/email/templates";
import { publicEnv } from "@/lib/env";
import { getStripe } from "@/lib/billing/stripe";
import { processStripeEvent } from "@/lib/billing/webhook";
import { createAdminClient } from "@/lib/supabase/admin";

/** Stripe webhook: ตรวจ signature ทุกครั้ง แล้วอัปเดตแพ็กเกจ */
export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers.get("stripe-signature");
  if (!secret || !process.env.STRIPE_SECRET_KEY) return new NextResponse("billing not configured", { status: 503 });
  if (!signature) return new NextResponse("missing signature", { status: 400 });

  const stripe = getStripe();
  const body = await req.text();
  let event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, secret);
  } catch {
    return new NextResponse("invalid signature", { status: 400 });
  }

  try {
    const result = await processStripeEvent(event, {
      admin: createAdminClient(),
      retrieveSubscription: (id) => stripe.subscriptions.retrieve(id),
      onPaymentFailed: (businessId) =>
        after(() =>
          notifyOwner(
            businessId,
            (businessName) => paymentFailedEmail({ businessName, url: `${publicEnv.siteUrl()}/settings/billing` }),
            { kind: "payment_failed", ref: event.id },
          ),
        ),
    });
    return NextResponse.json({ received: true, result });
  } catch (e) {
    console.error("[stripe webhook]", event.type, event.id, e instanceof Error ? e.message : e);
    return new NextResponse("processing failed", { status: 500 });
  }
}
