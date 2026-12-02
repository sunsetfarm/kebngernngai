import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Send } from "lucide-react";
import { Alert, Card, PageSkeleton } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { requireOnboardedBusiness } from "@/lib/auth";
import { getDocument, listPayments } from "@/lib/data/documents";
import { displayStatus, outstandingSatang } from "@/lib/documents/status";
import { todayInBangkok } from "@/lib/date-th";
import { formatBaht } from "@/lib/money";
import { publicEnv } from "@/lib/env";
import { uuidSchema } from "@/lib/validation/common";
import { sendDocument } from "../../payment-actions";
import { ReminderComposer } from "./reminder-composer";

export const metadata: Metadata = { title: "ทวงเงินอย่างสุภาพ" };

async function Remind({ params }: { params: PageProps<"/documents/[id]/remind">["params"] }) {
  const { business } = await requireOnboardedBusiness();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const [doc, payments] = await Promise.all([getDocument(id), listPayments(id)]);
  if (!doc) notFound();
  const today = todayInBangkok();
  const paid = payments.filter((p) => p.confirmed_at).reduce((s, p) => s + p.amount_satang, 0);
  const outstanding = outstandingSatang(doc, paid);
  const back = { href: `/documents/${doc.id}`, label: doc.number };

  if (doc.type !== "invoice" || outstanding <= 0) {
    return (
      <div className="space-y-5">
        <PageHeader title="ทวงเงินอย่างสุภาพ" back={back} />
        <Alert tone="info">เอกสารนี้ไม่มียอดค้างให้ทวง (ใช้ได้กับใบแจ้งหนี้ที่ส่งแล้วและยังจ่ายไม่ครบ)</Alert>
      </div>
    );
  }

  if (!doc.public_enabled || !doc.public_token) {
    return (
      <div className="space-y-5">
        <PageHeader title="ทวงเงินอย่างสุภาพ" back={back} />
        <Card className="space-y-3">
          <p>ข้อความทวงเงินจะแนบลิงก์ให้ลูกค้าสแกนจ่าย ต้องเปิดลิงก์ของเอกสารนี้ก่อน</p>
          <form action={sendDocument}>
            <input type="hidden" name="id" value={doc.id} />
            <input type="hidden" name="return" value="remind" />
            <Button type="submit" className="w-full">
              <Send aria-hidden size={18} /> เปิดลิงก์ให้ลูกค้า
            </Button>
          </form>
        </Card>
      </div>
    );
  }

  const overdue = displayStatus(doc, today) === "overdue";
  return (
    <div className="space-y-5">
      <PageHeader title="ทวงเงินอย่างสุภาพ" subtitle={`${doc.customer?.name ?? "ไม่ระบุลูกค้า"} · ค้าง ${formatBaht(outstanding)}`} back={back} />
      <ReminderComposer
        documentId={doc.id}
        initialTone={overdue ? "polite" : "friendly"}
        input={{
          businessName: business.name,
          customerName: doc.customer?.name ?? null,
          documentNumber: doc.number,
          outstandingSatang: outstanding,
          dueDate: doc.due_date,
          today,
          payUrl: `${publicEnv.siteUrl()}/p/${doc.public_token}`,
        }}
      />
    </div>
  );
}

export default function RemindPage(props: PageProps<"/documents/[id]/remind">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Remind params={props.params} />
    </Suspense>
  );
}
