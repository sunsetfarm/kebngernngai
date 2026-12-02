import { NextResponse, type NextRequest } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { getCurrentUser, getMyBusiness } from "@/lib/auth";
import { getDocument } from "@/lib/data/documents";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";
import { effectivePlan } from "@/lib/billing/plan";
import { getMySubscription } from "@/lib/billing/subscription";
import { loadLogo } from "@/lib/pdf/logo";
import { DocumentPdf } from "@/lib/pdf/document-pdf";
import { registerPdfFonts } from "@/lib/pdf/fonts";

export async function GET(_req: NextRequest, ctx: RouteContext<"/documents/[id]/pdf">) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("ต้องเข้าสู่ระบบ", { status: 401 });
  const { id } = await ctx.params;
  if (!uuidSchema.safeParse(id).success) return new NextResponse("ไม่พบเอกสาร", { status: 404 });

  const [business, doc] = await Promise.all([getMyBusiness(), getDocument(id)]);
  if (!business || !doc) return new NextResponse("ไม่พบเอกสาร", { status: 404 });

  const supabase = await createClient();
  const plan = effectivePlan(await getMySubscription());

  registerPdfFonts();
  const pdf = await renderToBuffer(
    <DocumentPdf doc={doc} business={business} logo={plan.limits.customBranding ? await loadLogo(supabase, business.logo_path) : null} watermark={plan.limits.pdfWatermark} />,
  );

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${doc.number}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
