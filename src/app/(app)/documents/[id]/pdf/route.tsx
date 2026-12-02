import { NextResponse, type NextRequest } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { getCurrentUser, getMyBusiness } from "@/lib/auth";
import { getDocument } from "@/lib/data/documents";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";
import { getPlan } from "@/config/plans";
import { sniffFileType } from "@/lib/file-sniff";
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
  const { data: sub } = await supabase.from("subscriptions").select("plan").maybeSingle();
  const plan = getPlan(sub?.plan);

  // โลโก้ (ไม่บังคับ) react-pdf รองรับ PNG/JPG
  let logo: { data: Buffer; format: "png" | "jpg" } | null = null;
  if (business.logo_path) {
    const { data: blob } = await supabase.storage.from("logos").download(business.logo_path);
    if (blob) {
      const bytes = Buffer.from(await blob.arrayBuffer());
      const type = sniffFileType(bytes);
      if (type === "image/png") logo = { data: bytes, format: "png" };
      if (type === "image/jpeg") logo = { data: bytes, format: "jpg" };
    }
  }

  registerPdfFonts();
  const pdf = await renderToBuffer(
    <DocumentPdf doc={doc} business={business} logo={logo} watermark={plan.limits.pdfWatermark} />,
  );

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${doc.number}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
