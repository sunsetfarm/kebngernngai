import { NextResponse, type NextRequest } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { getPublicDocument } from "@/lib/data/public-document";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { getPlan } from "@/config/plans";
import { DocumentPdf } from "@/lib/pdf/document-pdf";
import { registerPdfFonts } from "@/lib/pdf/fonts";
import { loadLogo } from "@/lib/pdf/logo";

export async function GET(_req: NextRequest, ctx: RouteContext<"/p/[token]/pdf">) {
  if (!(await rateLimit("public-pdf", 20, 60))) {
    return new NextResponse("เรียกบ่อยเกินไป ลองใหม่ภายหลัง", { status: 429 });
  }
  const { token } = await ctx.params;
  const data = await getPublicDocument(token);
  if (!data) return new NextResponse("ไม่พบเอกสาร", { status: 404 });

  const admin = createAdminClient();
  const { data: sub } = await admin.from("subscriptions").select("plan").eq("business_id", data.business.id).maybeSingle();

  registerPdfFonts();
  const pdf = await renderToBuffer(
    <DocumentPdf
      doc={data.doc}
      business={data.business}
      logo={await loadLogo(admin, data.business.logo_path)}
      watermark={getPlan(sub?.plan).limits.pdfWatermark}
    />,
  );
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${data.doc.number}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
