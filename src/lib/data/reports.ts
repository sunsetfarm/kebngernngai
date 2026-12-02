import "server-only";
import { createClient } from "@/lib/supabase/server";
import { displayStatus, daysOverdue } from "@/lib/documents/status";
import type { DocumentType, StoredStatus } from "@/lib/documents/types";
import { bangkokMonthKey, lastMonthKeys, monthStartIso } from "@/lib/reports/months";
import { buildTaxReport, type TaxDocument, type TaxPayment, type TaxReceipt, type TaxReport } from "@/lib/reports/tax";

const AWAITING = ["sent", "viewed", "partially_paid"];

export interface Debtor {
  id: string;
  number: string;
  customer: { id: string; name: string } | null;
  due_date: string | null;
  outstanding_satang: number;
  days_overdue: number;
  overdue: boolean;
}

export interface DashboardData {
  receivedThisMonth: number;
  totalOutstanding: number;
  overdueCount: number;
  monthly: { month: string; received_satang: number }[];
  debtors: Debtor[];
}

interface AwaitingRow {
  id: string;
  number: string;
  type: DocumentType;
  status: StoredStatus;
  due_date: string | null;
  amount_due_satang: number;
  customer: { id: string; name: string } | null;
  payments: { amount_satang: number; confirmed_at: string | null }[];
}

interface StandaloneReceiptRow {
  id: string;
  number: string;
  issue_date: string;
  total_satang: number;
  vat_satang: number;
  withholding_satang: number;
  amount_due_satang: number;
  customer: { name: string } | null;
  source: { type: DocumentType } | null;
}

/** ใบเสร็จที่ไม่ได้ออกต่อจากใบแจ้งหนี้ (ถ้าออกต่อจากใบแจ้งหนี้ เงินถูกนับจากการรับเงินของใบแจ้งหนี้แล้ว) */
async function standaloneReceipts(fromDate: string, toDate?: string): Promise<StandaloneReceiptRow[]> {
  const supabase = await createClient();
  let q = supabase
    .from("documents")
    .select(
      "id, number, issue_date, total_satang, vat_satang, withholding_satang, amount_due_satang, customer:customers(name), source:source_document_id(type)",
    )
    .eq("type", "receipt")
    .not("status", "in", "(draft,cancelled)")
    .gte("issue_date", fromDate);
  if (toDate) q = q.lte("issue_date", toDate);
  const { data } = await q;
  return ((data ?? []) as unknown as StandaloneReceiptRow[])
    .filter((r) => r.source?.type !== "invoice")
    .map((r) => ({
      ...r,
      total_satang: Number(r.total_satang),
      vat_satang: Number(r.vat_satang),
      withholding_satang: Number(r.withholding_satang),
      amount_due_satang: Number(r.amount_due_satang),
    }));
}

/** ข้อมูลหน้าแรก: ตอบว่า "ใครยังไม่จ่ายเงินฉัน" + รายรับ 6 เดือน */
export async function getDashboard(today: string): Promise<DashboardData> {
  const supabase = await createClient();
  const months = lastMonthKeys(today, 6);
  const since = monthStartIso(months[0]);

  const [awaitingRes, paymentsRes, receipts] = await Promise.all([
    supabase
      .from("documents")
      .select("id, number, type, status, due_date, amount_due_satang, customer:customers(id, name), payments(amount_satang, confirmed_at)")
      .eq("type", "invoice")
      .in("status", AWAITING),
    supabase
      .from("payments")
      .select("amount_satang, paid_at, document:documents!inner(status)")
      .not("confirmed_at", "is", null)
      .neq("document.status", "cancelled")
      .gte("paid_at", since),
    standaloneReceipts(`${months[0]}-01`),
  ]);

  const debtors: Debtor[] = [];
  for (const d of (awaitingRes.data ?? []) as unknown as AwaitingRow[]) {
    const paid = d.payments.filter((p) => p.confirmed_at).reduce((s, p) => s + Number(p.amount_satang), 0);
    const outstanding = Math.max(0, Number(d.amount_due_satang) - paid);
    if (!outstanding) continue;
    const overdue = displayStatus(d, today) === "overdue";
    debtors.push({
      id: d.id,
      number: d.number,
      customer: d.customer,
      due_date: d.due_date,
      outstanding_satang: outstanding,
      overdue,
      days_overdue: overdue && d.due_date ? daysOverdue(d.due_date, today) : 0,
    });
  }
  // ค้างนานสุดขึ้นก่อน (ครบกำหนดเก่าสุด) แล้วตามยอด
  debtors.sort(
    (a, b) =>
      (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || b.outstanding_satang - a.outstanding_satang,
  );

  const byMonth = new Map(months.map((m) => [m, 0]));
  for (const p of (paymentsRes.data ?? []) as unknown as { amount_satang: number; paid_at: string }[]) {
    const key = bangkokMonthKey(p.paid_at);
    if (byMonth.has(key)) byMonth.set(key, byMonth.get(key)! + Number(p.amount_satang));
  }
  for (const r of receipts) {
    const key = r.issue_date.slice(0, 7);
    if (byMonth.has(key)) byMonth.set(key, byMonth.get(key)! + r.amount_due_satang);
  }
  const monthly = months.map((m) => ({ month: m, received_satang: byMonth.get(m)! }));

  return {
    receivedThisMonth: monthly[monthly.length - 1].received_satang,
    totalOutstanding: debtors.reduce((s, d) => s + d.outstanding_satang, 0),
    overdueCount: debtors.filter((d) => d.overdue).length,
    monthly,
    debtors,
  };
}

/** รายงานรายรับทั้งปี (ปี ค.ศ.) */
export async function getTaxReport(year: number): Promise<TaxReport> {
  const supabase = await createClient();
  const from = `${year}-01-01T00:00:00+07:00`;
  const to = `${year + 1}-01-01T00:00:00+07:00`;

  const { data: inYear } = await supabase
    .from("payments")
    .select("document_id, document:documents!inner(status)")
    .not("confirmed_at", "is", null)
    .neq("document.status", "cancelled")
    .gte("paid_at", from)
    .lt("paid_at", to);
  const docIds = [...new Set(((inYear ?? []) as { document_id: string }[]).map((p) => p.document_id))];

  let documents: TaxDocument[] = [];
  let payments: TaxPayment[] = [];
  if (docIds.length) {
    const [docsRes, paysRes] = await Promise.all([
      supabase
        .from("documents")
        .select("id, number, total_satang, vat_satang, withholding_satang, amount_due_satang, customer:customers(name)")
        .in("id", docIds),
      supabase
        .from("payments")
        .select("id, document_id, amount_satang, paid_at")
        .in("document_id", docIds)
        .not("confirmed_at", "is", null)
        .lt("paid_at", to),
    ]);
    documents = ((docsRes.data ?? []) as unknown as (Omit<TaxDocument, "customer_name"> & { customer: { name: string } | null })[]).map(
      (d) => ({
        id: d.id,
        number: d.number,
        customer_name: d.customer?.name ?? null,
        total_satang: Number(d.total_satang),
        vat_satang: Number(d.vat_satang),
        withholding_satang: Number(d.withholding_satang),
        amount_due_satang: Number(d.amount_due_satang),
      }),
    );
    payments = ((paysRes.data ?? []) as TaxPayment[]).map((p) => ({ ...p, amount_satang: Number(p.amount_satang) }));
  }

  const receipts: TaxReceipt[] = (await standaloneReceipts(`${year}-01-01`, `${year}-12-31`)).map((r) => ({
    id: r.id,
    number: r.number,
    issue_date: r.issue_date,
    customer_name: r.customer?.name ?? null,
    total_satang: r.total_satang,
    vat_satang: r.vat_satang,
    withholding_satang: r.withholding_satang,
    amount_due_satang: r.amount_due_satang,
  }));

  return buildTaxReport({ year, documents, payments, receipts });
}

/** ปีที่มีข้อมูลให้เลือก (ปีนี้ + ย้อนหลัง 4 ปี) */
export function reportYears(today: string): number[] {
  const y = Number(today.slice(0, 4));
  return [y, y - 1, y - 2, y - 3, y - 4];
}
