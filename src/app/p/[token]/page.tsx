import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CheckCircle2, Clock, Download, XCircle } from "lucide-react";
import { Alert, Card, PageSkeleton } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { DocumentPaper } from "@/components/document-paper";
import { getPublicDocument } from "@/lib/data/public-document";
import { DOCUMENT_TYPE_LABEL } from "@/lib/documents/types";
import { formatBaht } from "@/lib/money";
import { formatThaiDate } from "@/lib/date-th";
import { APP_NAME } from "@/config/app";
import { MarkViewed } from "./mark-viewed";
import { SlipForm } from "./slip-form";

// ไม่ให้ search engine เก็บหน้าเอกสารของลูกค้า
export const metadata: Metadata = {
  title: "เอกสารจากร้าน",
  robots: { index: false, follow: false },
};

async function PublicDocumentView({ params }: { params: PageProps<"/p/[token]">["params"] }) {
  const { token } = await params;
  const data = await getPublicDocument(token);
  if (!data) notFound();
  const { doc, business, paidSatang, pendingSlips } = data;
  const outstanding = Math.max(0, doc.amount_due_satang - paidSatang);
  const isInvoice = doc.type === "invoice";
  const awaiting = isInvoice && !["cancelled", "paid"].includes(doc.status) && outstanding > 0;

  return (
    <div className="space-y-5">
      <MarkViewed token={token} />
      <div>
        <p className="text-muted">{business.name}</p>
        <h1 className="text-2xl font-bold">
          {DOCUMENT_TYPE_LABEL[doc.type]} {doc.number}
        </h1>
      </div>

      {doc.status === "cancelled" ? (
        <Alert tone="danger">
          <span className="flex items-center gap-2">
            <XCircle aria-hidden size={20} /> เอกสารนี้ถูกยกเลิกแล้ว ไม่ต้องชำระเงิน
          </span>
        </Alert>
      ) : isInvoice && (doc.status === "paid" || outstanding === 0) ? (
        <Alert tone="success">
          <span className="flex items-center gap-2 font-semibold">
            <CheckCircle2 aria-hidden size={20} /> ชำระครบแล้ว ขอบคุณค่ะ
          </span>
        </Alert>
      ) : null}

      {awaiting ? (
        <Card className="space-y-1 text-center">
          <p className="text-muted">ยอดที่ต้องชำระ</p>
          <p className="tabular text-3xl font-bold text-primary">{formatBaht(outstanding)}</p>
          {paidSatang ? <p className="text-sm text-muted">ชำระแล้ว {formatBaht(paidSatang)}</p> : null}
          {doc.due_date ? <p className="text-sm text-muted">ครบกำหนด {formatThaiDate(doc.due_date)}</p> : null}
        </Card>
      ) : null}

      {pendingSlips > 0 && awaiting ? (
        <Alert tone="info">
          <span className="flex items-center gap-2">
            <Clock aria-hidden size={20} /> ได้รับสลิปแล้ว ร้านกำลังตรวจสอบ
          </span>
        </Alert>
      ) : null}

      <DocumentPaper doc={doc} business={business} qrAmountSatang={outstanding} />

      {awaiting ? (
        <Card className="space-y-4">
          <h2 className="text-lg font-semibold">โอนแล้ว? แจ้งสลิปให้ร้าน</h2>
          <SlipForm token={token} outstandingSatang={outstanding} />
        </Card>
      ) : null}

      <ButtonLink href={`/p/${token}/pdf`} variant="secondary" size="lg">
        <Download aria-hidden size={20} /> ดาวน์โหลด PDF
      </ButtonLink>
    </div>
  );
}

export default function PublicDocumentPage({ params }: PageProps<"/p/[token]">) {
  return (
    <main id="main" className="mx-auto w-full max-w-2xl flex-1 space-y-6 px-4 py-6">
      <Suspense fallback={<PageSkeleton />}>
        <PublicDocumentView params={params} />
      </Suspense>
      <p className="text-center text-sm text-muted">ส่งผ่าน {APP_NAME}</p>
    </main>
  );
}
