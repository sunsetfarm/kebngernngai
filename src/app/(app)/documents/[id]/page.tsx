import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowRightLeft, Ban, Check, Copy, Download, ExternalLink, LinkIcon, MessageCircle, Pencil, Send, Trash2, X } from "lucide-react";
import { Alert, Card, PageSkeleton } from "@/components/ui/card";
import { ConfirmAction } from "@/components/confirm-action";
import { Button, ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/status-badge";
import { DocumentPaper } from "@/components/document-paper";
import { requireOnboardedBusiness } from "@/lib/auth";
import {
  getDerivedDocuments,
  getDocument,
  listAuditTrail,
  listPayments,
  type AuditEntry,
  type DocumentDetail,
  type PaymentRow,
} from "@/lib/data/documents";
import { displayStatus, isEditable, outstandingSatang } from "@/lib/documents/status";
import { DOCUMENT_TYPE_LABEL, NEXT_TYPE } from "@/lib/documents/types";
import { describeAudit, paymentMethodLabel } from "@/lib/documents/audit";
import { formatThaiDate, formatThaiDateTime, todayInBangkok } from "@/lib/date-th";
import { formatBaht } from "@/lib/money";
import { publicEnv } from "@/lib/env";
import { uuidSchema } from "@/lib/validation/common";
import { convertDocument, duplicateDocument } from "../actions";
import {
  cancelDocument,
  confirmPayment,
  deletePayment,
  disablePublicLink,
  rejectPayment,
  sendDocument,
} from "../payment-actions";
import { ShareLink } from "./share-link";
import { QUOTA_MESSAGE } from "@/config/plans";
import { RecordPaymentForm } from "./record-payment-form";

export const metadata: Metadata = { title: "เอกสาร" };

const FLASH: Record<string, { tone: "success" | "danger"; text: string }> = {
  created: { tone: "success", text: "บันทึกเอกสารแล้ว" },
  saved: { tone: "success", text: "บันทึกการแก้ไขแล้ว" },
  converted: { tone: "success", text: "สร้างเอกสารใหม่จากเอกสารเดิมแล้ว ตรวจรายละเอียดแล้วแก้ไขได้" },
  duplicated: { tone: "success", text: "ทำสำเนาแล้ว เป็นเอกสารใหม่สถานะร่าง" },
  shared: { tone: "success", text: "เปิดลิงก์ให้ลูกค้าแล้ว คัดลอกลิงก์หรือส่งทาง LINE ได้เลย" },
  linkoff: { tone: "success", text: "ปิดลิงก์แล้ว ลูกค้าจะเปิดลิงก์เดิมไม่ได้" },
  cancelled: { tone: "success", text: "ยกเลิกเอกสารแล้ว" },
  paid: { tone: "success", text: "บันทึกรับเงินแล้ว" },
  confirmed: { tone: "success", text: "ยืนยันรับเงินแล้ว" },
  rejected: { tone: "success", text: "ปฏิเสธสลิปแล้ว" },
  pdeleted: { tone: "success", text: "ลบรายการรับเงินแล้ว" },
};

async function Detail({ params, searchParams }: { params: PageProps<"/documents/[id]">["params"]; searchParams: PageProps<"/documents/[id]">["searchParams"] }) {
  const { business } = await requireOnboardedBusiness();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const [doc, derived, sp, payments, trail] = await Promise.all([
    getDocument(id),
    getDerivedDocuments(id),
    searchParams,
    listPayments(id),
    listAuditTrail(id),
  ]);
  if (!doc) notFound();
  const today = todayInBangkok();
  const paid = payments.filter((p) => p.confirmed_at).reduce((s, p) => s + p.amount_satang, 0);
  const outstanding = outstandingSatang(doc, paid);

  const flashKey = Object.keys(FLASH).find((k) => sp[k] === "1");
  const next = NEXT_TYPE[doc.type];
  const editable = isEditable(doc.status);

  return (
    <div className="space-y-5">
      <PageHeader
        title={doc.number}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            {DOCUMENT_TYPE_LABEL[doc.type]} <StatusBadge status={displayStatus(doc, today)} />
          </span>
        }
        back={{ href: "/documents", label: "เอกสาร" }}
      />

      {flashKey ? <Alert tone={FLASH[flashKey].tone}>{FLASH[flashKey].text}</Alert> : null}
      {sp.error === "locked" ? <Alert tone="danger">เอกสารนี้แก้ไขไม่ได้แล้ว ใช้ &quot;ทำสำเนา&quot; เพื่อออกใบใหม่</Alert> : null}
      {sp.error === "action" ? <Alert tone="danger">ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง</Alert> : null}
      {sp.error === "cancel" ? <Alert tone="danger">เอกสารที่รับเงินครบแล้วยกเลิกไม่ได้</Alert> : null}
      {sp.error === "quota" ? (
        <Alert tone="danger">
          {QUOTA_MESSAGE.documents}{" "}
          <Link href="/settings/billing" className="font-semibold text-primary underline">
            ดูแพ็กเกจ
          </Link>
        </Alert>
      ) : null}
      {sp.error === "derive" ? <Alert tone="danger">สร้างเอกสารใหม่ไม่สำเร็จ ลองใหม่อีกครั้ง</Alert> : null}

      <div className="grid grid-cols-2 gap-2">
        <ButtonLink href={`/documents/${doc.id}/pdf`} variant="primary" className="col-span-2 min-h-12">
          <Download aria-hidden size={20} /> ดาวน์โหลด PDF
        </ButtonLink>
        {editable ? (
          <ButtonLink href={`/documents/${doc.id}/edit`} variant="secondary">
            <Pencil aria-hidden size={18} /> แก้ไข
          </ButtonLink>
        ) : null}
        <form action={duplicateDocument} className={editable ? "" : "col-span-2"}>
          <input type="hidden" name="id" value={doc.id} />
          <Button type="submit" variant="secondary" className="w-full">
            <Copy aria-hidden size={18} /> ทำสำเนา
          </Button>
        </form>
        {next ? (
          <form action={convertDocument} className="col-span-2">
            <input type="hidden" name="id" value={doc.id} />
            <Button type="submit" variant="secondary" className="w-full">
              <ArrowRightLeft aria-hidden size={18} /> สร้าง{DOCUMENT_TYPE_LABEL[next]}จากเอกสารนี้
            </Button>
          </form>
        ) : null}
      </div>

      {derived.length ? (
        <Alert tone="info">
          มีเอกสารที่สร้างต่อจากใบนี้:{" "}
          {derived.map((d, i) => (
            <span key={d.id}>
              {i ? ", " : ""}
              <Link href={`/documents/${d.id}`} className="font-semibold text-primary underline">
                {d.number}
              </Link>
            </span>
          ))}
        </Alert>
      ) : null}

      <ShareCard doc={doc} businessName={business.name} outstanding={outstanding} />

      {doc.type === "invoice" && doc.status !== "draft" ? (
        <PaymentsCard doc={doc} payments={payments} paid={paid} outstanding={outstanding} today={today} />
      ) : null}

      <DocumentPaper doc={doc} business={business} qrAmountSatang={outstanding || undefined} />

      <AuditCard trail={trail} />

      {doc.status !== "cancelled" && doc.status !== "paid" ? (
        <ConfirmAction
          action={cancelDocument}
          fields={{ id: doc.id }}
          label={
            <>
              <Ban aria-hidden size={18} /> ยกเลิกเอกสารนี้
            </>
          }
          question={
            <>
              ยกเลิก <strong>{doc.number}</strong> ใช่ไหม? ลิงก์ลูกค้าจะถูกปิด และเลขที่เอกสารนี้จะไม่ถูกนำกลับมาใช้
            </>
          }
          confirmLabel="ยืนยันยกเลิกเอกสาร"
          className="w-full"
        />
      ) : null}
    </div>
  );
}

function ShareCard({ doc, businessName, outstanding }: { doc: DocumentDetail; businessName: string; outstanding: number }) {
  if (doc.status === "cancelled") return null;
  const label = DOCUMENT_TYPE_LABEL[doc.type];
  if (!doc.public_enabled || !doc.public_token) {
    return (
      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">ส่งให้ลูกค้า</h2>
        <p className="text-muted">
          สร้างลิงก์ให้ลูกค้าเปิดดู{label} สแกน QR พร้อมเพย์ และส่งสลิปได้เองโดยไม่ต้องสมัครสมาชิก
          {doc.status === "draft" ? " (สถานะจะเปลี่ยนเป็น \"ส่งแล้ว\")" : ""}
        </p>
        <form action={sendDocument}>
          <input type="hidden" name="id" value={doc.id} />
          <Button type="submit" className="w-full min-h-12">
            <Send aria-hidden size={18} /> {doc.status === "draft" ? "ส่งเอกสาร (สร้างลิงก์)" : "เปิดลิงก์ให้ลูกค้า"}
          </Button>
        </form>
      </Card>
    );
  }
  const url = `${publicEnv.siteUrl()}/p/${doc.public_token}`;
  const amountText = outstanding > 0 ? ` ยอด ${formatBaht(outstanding)}` : "";
  const message = `${businessName} ส่ง${label}เลขที่ ${doc.number}${amountText} ให้ค่ะ ดูรายละเอียดและชำระเงินได้ที่ลิงก์นี้`;
  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <LinkIcon aria-hidden size={18} /> ลิงก์สำหรับลูกค้า
        </h2>
        <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-sm text-primary underline">
          เปิดดู <ExternalLink aria-hidden size={14} />
        </a>
      </div>
      {doc.viewed_at ? (
        <p className="text-sm text-muted">ลูกค้าเปิดดูครั้งแรกเมื่อ {formatThaiDateTime(doc.viewed_at)}</p>
      ) : (
        <p className="text-sm text-muted">ลูกค้ายังไม่ได้เปิดดู</p>
      )}
      <ShareLink url={url} message={message} />
      <form action={disablePublicLink}>
        <input type="hidden" name="id" value={doc.id} />
        <Button type="submit" variant="ghost" size="md" className="w-full text-muted">
          ปิดลิงก์นี้
        </Button>
      </form>
    </Card>
  );
}

function PaymentsCard({
  doc,
  payments,
  paid,
  outstanding,
  today,
}: {
  doc: DocumentDetail;
  payments: PaymentRow[];
  paid: number;
  outstanding: number;
  today: string;
}) {
  const pending = payments.filter((p) => !p.confirmed_at && !p.rejected_at);
  const others = payments.filter((p) => p.confirmed_at || p.rejected_at);
  return (
    <Card className="space-y-4">
      <h2 className="text-lg font-semibold">การรับเงิน</h2>
      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-accent-soft p-3">
          <dt className="text-sm text-muted">รับแล้ว</dt>
          <dd className="text-lg font-semibold">{formatBaht(paid)}</dd>
        </div>
        <div className="rounded-xl bg-warning-soft p-3">
          <dt className="text-sm text-muted">ค้างชำระ</dt>
          <dd className="text-lg font-semibold">{formatBaht(outstanding)}</dd>
        </div>
      </dl>

      {outstanding > 0 ? (
        <ButtonLink href={`/documents/${doc.id}/remind`} variant="secondary" className="w-full">
          <MessageCircle aria-hidden size={18} /> ทวงอย่างสุภาพ
        </ButtonLink>
      ) : null}

      {pending.length ? (
        <section aria-labelledby="pending-slips" className="space-y-3">
          <h3 id="pending-slips" className="font-semibold">
            สลิปรอตรวจ ({pending.length})
          </h3>
          {pending.map((p) => (
            <div key={p.id} className="space-y-3 rounded-xl border border-warning/40 p-4">
              <PaymentSummary p={p} />
              {p.slip_url ? (
                <a href={p.slip_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary underline">
                  ดูสลิป <ExternalLink aria-hidden size={14} />
                </a>
              ) : null}
              <p className="text-sm text-muted">ตรวจยอดในแอปธนาคารก่อนกดยืนยัน สลิปอาจถูกปลอมแปลงได้</p>
              <div className="grid grid-cols-2 gap-2">
                <form action={confirmPayment}>
                  <input type="hidden" name="id" value={doc.id} />
                  <input type="hidden" name="payment_id" value={p.id} />
                  <Button type="submit" className="w-full">
                    <Check aria-hidden size={18} /> ยืนยันรับเงินแล้ว
                  </Button>
                </form>
                <form action={rejectPayment}>
                  <input type="hidden" name="id" value={doc.id} />
                  <input type="hidden" name="payment_id" value={p.id} />
                  <Button type="submit" variant="secondary" className="w-full">
                    <X aria-hidden size={18} /> ปฏิเสธ
                  </Button>
                </form>
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {others.length ? (
        <ul className="divide-y divide-border">
          {others.map((p) => (
            <li key={p.id} className="space-y-2 py-3">
              <PaymentSummary p={p} />
              {p.slip_url ? (
                <a href={p.slip_url} target="_blank" rel="noopener noreferrer" className="text-sm text-primary underline">
                  ดูสลิป
                </a>
              ) : null}
              <ConfirmAction
                action={deletePayment}
                fields={{ id: doc.id, payment_id: p.id }}
                label={
                  <>
                    <Trash2 aria-hidden size={16} /> ลบรายการนี้
                  </>
                }
                question={<>ลบรายการรับเงิน {formatBaht(p.amount_satang)} ใช่ไหม? สถานะเอกสารจะคำนวณใหม่</>}
                confirmLabel="ยืนยันลบ"
              />
            </li>
          ))}
        </ul>
      ) : null}

      {outstanding > 0 ? (
        <details className="rounded-xl border border-border p-4">
          <summary className="cursor-pointer font-semibold">บันทึกรับเงินเอง (เงินสด/โอนโดยไม่ส่งสลิป)</summary>
          <div className="mt-4">
            <RecordPaymentForm id={doc.id} outstandingSatang={outstanding} today={today} />
          </div>
        </details>
      ) : null}
    </Card>
  );
}

function PaymentSummary({ p }: { p: PaymentRow }) {
  const state = p.rejected_at ? "ปฏิเสธแล้ว" : p.confirmed_at ? "ยืนยันแล้ว" : "รอตรวจ";
  return (
    <div className="space-y-1">
      <p className="flex flex-wrap items-baseline justify-between gap-2">
        <span className={`text-lg font-semibold ${p.rejected_at ? "text-muted line-through" : ""}`}>{formatBaht(p.amount_satang)}</span>
        <span className="text-sm text-muted">{state}</span>
      </p>
      <p className="text-sm text-muted">
        {paymentMethodLabel(p.method)} · {p.source === "public_slip" ? "ลูกค้าส่งสลิป" : "บันทึกเอง"} · {formatThaiDate(p.paid_at)}
      </p>
      {p.payer_note ? <p className="text-sm">ข้อความจากลูกค้า: {p.payer_note}</p> : null}
      {p.note ? <p className="text-sm">หมายเหตุ: {p.note}</p> : null}
    </div>
  );
}

function AuditCard({ trail }: { trail: AuditEntry[] }) {
  if (!trail.length) return null;
  return (
    <Card>
      <details>
        <summary className="cursor-pointer text-lg font-semibold">ประวัติเอกสาร</summary>
        <ol className="mt-3 space-y-3 border-l-2 border-border pl-4">
          {trail.map((t) => (
            <li key={t.id}>
              <p>{describeAudit(t)}</p>
              <p className="text-sm text-muted">{formatThaiDateTime(t.created_at)}</p>
            </li>
          ))}
        </ol>
      </details>
    </Card>
  );
}

export default function DocumentPage(props: PageProps<"/documents/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Detail params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
