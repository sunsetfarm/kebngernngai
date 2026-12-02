"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { BookmarkPlus, Plus, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, Card } from "@/components/ui/card";
import { calculateTotals, type Totals } from "@/lib/documents/totals";
import { DOCUMENT_TYPE_LABEL, type DocumentType } from "@/lib/documents/types";
import { formatBaht, formatSatang, parseBahtToSatang } from "@/lib/money";
import type { VatMode, WithholdingRateBp } from "@/config/tax";
import type { FormState } from "@/lib/form-state";
import { saveDocument } from "./actions";
import { newItem, type EditorItem } from "./editor-item";

export interface EditorInitial {
  id?: string;
  number?: string;
  type: DocumentType;
  customer_id: string;
  issue_date: string;
  due_date: string;
  discount: string;
  shipping: string;
  vat_mode: VatMode;
  withholding_rate_bp: WithholdingRateBp;
  notes: string;
  source_document_id?: string;
  items: EditorItem[];
}

interface Props {
  initial: EditorInitial;
  customers: { id: string; name: string }[];
  templates: { id: string; name: string; unit: string | null; unit_price_satang: number }[];
  vatRegistered: boolean;
  businessKind: "seller" | "freelancer";
}

const inputClass =
  "block w-full min-h-12 rounded-xl border border-border bg-surface px-3 py-2 text-base aria-[invalid=true]:border-danger";
const labelClass = "block text-sm font-medium";

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} role="alert" className="text-sm font-medium text-danger">
      {message}
    </p>
  ) : null;
}

export function DocumentEditor({ initial, customers, templates, vatRegistered, businessKind }: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveDocument, {});
  const [doc, setDoc] = useState(initial);
  const e = state.errors ?? {};
  const isNew = !initial.id;

  const set = <K extends keyof EditorInitial>(key: K, value: EditorInitial[K]) => setDoc((d) => ({ ...d, [key]: value }));
  const setItem = (key: string, patch: Partial<EditorItem>) =>
    setDoc((d) => ({ ...d, items: d.items.map((i) => (i.key === key ? { ...i, ...patch } : i)) }));

  // คำนวณยอดสดๆ ด้วยสูตรเดียวกับ server (server คำนวณใหม่อีกรอบตอนบันทึก)
  const totals: Totals | null = useMemo(() => {
    try {
      return calculateTotals({
        items: doc.items.map((i) => ({ quantity: i.quantity || "0", unitPriceSatang: parseBahtToSatang(i.unit_price) ?? NaN })),
        discountSatang: parseBahtToSatang(doc.discount || "0") ?? NaN,
        shippingSatang: parseBahtToSatang(doc.shipping || "0") ?? NaN,
        vatMode: vatRegistered ? doc.vat_mode : "none",
        withholdingRateBp: doc.withholding_rate_bp,
      });
    } catch {
      return null;
    }
  }, [doc, vatRegistered]);

  const payload = JSON.stringify({
    id: doc.id,
    type: doc.type,
    customer_id: doc.customer_id,
    issue_date: doc.issue_date,
    due_date: doc.type === "receipt" ? "" : doc.due_date,
    discount: doc.discount,
    shipping: doc.shipping,
    vat_mode: vatRegistered ? doc.vat_mode : "none",
    withholding_rate_bp: String(doc.withholding_rate_bp),
    notes: doc.notes,
    source_document_id: doc.source_document_id,
    items: doc.items.map(({ name, quantity, unit, unit_price, save_template }) => ({ name, quantity, unit, unit_price, save_template })),
  });

  const returnTo = `/documents/new?type=${doc.type}`;

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="payload" value={payload} />
      {state.message ? <Alert tone="danger">{state.message}</Alert> : null}

      {/* ประเภทเอกสาร */}
      {isNew ? (
        <fieldset className="space-y-2">
          <legend className={labelClass}>ประเภทเอกสาร</legend>
          <div className="grid grid-cols-3 gap-2">
            {(["quotation", "invoice", "receipt"] as const).map((t) => (
              <label
                key={t}
                className={`flex min-h-12 cursor-pointer items-center justify-center rounded-xl border-2 px-2 text-center text-sm font-medium has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ring ${
                  doc.type === t ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface"
                }`}
              >
                <input type="radio" className="sr-only" name="type-choice" checked={doc.type === t} onChange={() => set("type", t)} />
                {DOCUMENT_TYPE_LABEL[t]}
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

      {/* ลูกค้า + วันที่ */}
      <Card className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="customer_id" className={labelClass}>
            ลูกค้า
          </label>
          <select
            id="customer_id"
            value={doc.customer_id}
            onChange={(ev) => set("customer_id", ev.target.value)}
            className={inputClass}
          >
            <option value="">— ไม่ระบุลูกค้า —</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {isNew ? (
            <Link href={`/customers/new?returnTo=${encodeURIComponent(returnTo)}`} className="inline-flex min-h-11 items-center gap-1 text-primary">
              <UserPlus aria-hidden size={18} /> เพิ่มลูกค้าใหม่
            </Link>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="issue_date" className={labelClass}>
              วันที่ออก
            </label>
            <input
              id="issue_date"
              type="date"
              value={doc.issue_date}
              onChange={(ev) => set("issue_date", ev.target.value)}
              className={inputClass}
              aria-invalid={e.issue_date ? true : undefined}
            />
            <FieldError id="issue_date-error" message={e.issue_date} />
          </div>
          {doc.type !== "receipt" ? (
            <div className="space-y-1.5">
              <label htmlFor="due_date" className={labelClass}>
                {doc.type === "quotation" ? "ยืนราคาถึง" : "ครบกำหนดจ่าย"}
              </label>
              <input
                id="due_date"
                type="date"
                value={doc.due_date}
                min={doc.issue_date}
                onChange={(ev) => set("due_date", ev.target.value)}
                className={inputClass}
                aria-invalid={e.due_date ? true : undefined}
                aria-describedby={e.due_date ? "due_date-error" : undefined}
              />
              <FieldError id="due_date-error" message={e.due_date} />
            </div>
          ) : null}
        </div>
      </Card>

      {/* รายการ */}
      <section aria-labelledby="items-heading" className="space-y-3">
        <h2 id="items-heading" className="text-lg font-semibold">
          รายการ
        </h2>
        {e.items ? <Alert tone="danger">{e.items}</Alert> : null}
        <ol className="space-y-3">
          {doc.items.map((item, idx) => {
            const p = `items.${idx}`;
            const amount = totals?.lineAmountsSatang[idx];
            return (
              <li key={item.key}>
                <Card className="space-y-3 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-muted">รายการที่ {idx + 1}</span>
                    {doc.items.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => setDoc((d) => ({ ...d, items: d.items.filter((i) => i.key !== item.key) }))}
                        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-danger hover:bg-danger-soft"
                        aria-label={`ลบรายการที่ ${idx + 1}`}
                      >
                        <Trash2 aria-hidden size={20} />
                      </button>
                    ) : null}
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor={`${p}.name`} className={labelClass}>
                      ชื่อสินค้า / บริการ
                    </label>
                    <input
                      id={`${p}.name`}
                      value={item.name}
                      maxLength={300}
                      onChange={(ev) => setItem(item.key, { name: ev.target.value })}
                      className={inputClass}
                      aria-invalid={e[`${p}.name`] ? true : undefined}
                    />
                    <FieldError id={`${p}.name-error`} message={e[`${p}.name`]} />
                  </div>
                  <div className="grid grid-cols-[1fr_1fr_1.4fr] gap-2">
                    <div className="space-y-1.5">
                      <label htmlFor={`${p}.quantity`} className={labelClass}>
                        จำนวน
                      </label>
                      <input
                        id={`${p}.quantity`}
                        inputMode="decimal"
                        value={item.quantity}
                        onChange={(ev) => setItem(item.key, { quantity: ev.target.value })}
                        className={`${inputClass} tabular`}
                        aria-invalid={e[`${p}.quantity`] ? true : undefined}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor={`${p}.unit`} className={labelClass}>
                        หน่วย
                      </label>
                      <input
                        id={`${p}.unit`}
                        value={item.unit}
                        maxLength={30}
                        placeholder="ชิ้น"
                        onChange={(ev) => setItem(item.key, { unit: ev.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor={`${p}.unit_price`} className={labelClass}>
                        ราคา/หน่วย (บาท)
                      </label>
                      <input
                        id={`${p}.unit_price`}
                        inputMode="decimal"
                        value={item.unit_price}
                        placeholder="0.00"
                        onChange={(ev) => setItem(item.key, { unit_price: ev.target.value })}
                        className={`${inputClass} tabular`}
                        aria-invalid={e[`${p}.unit_price`] ? true : undefined}
                      />
                    </div>
                  </div>
                  <FieldError id={`${p}.quantity-error`} message={e[`${p}.quantity`]} />
                  <FieldError id={`${p}.unit_price-error`} message={e[`${p}.unit_price`]} />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex min-h-11 items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={item.save_template}
                        onChange={(ev) => setItem(item.key, { save_template: ev.target.checked })}
                        className="h-5 w-5 accent-[var(--primary)]"
                      />
                      <BookmarkPlus aria-hidden size={16} /> เก็บเป็นรายการใช้บ่อย
                    </label>
                    <span className="tabular font-semibold">{amount !== undefined ? formatBaht(amount) : "—"}</span>
                  </div>
                </Card>
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => setDoc((d) => ({ ...d, items: [...d.items, newItem()] }))}>
            <Plus aria-hidden size={18} /> เพิ่มรายการ
          </Button>
          {templates.length ? (
            <div>
              <label htmlFor="template-picker" className="sr-only">
                เลือกจากรายการใช้บ่อย
              </label>
              <select
                id="template-picker"
                value=""
                onChange={(ev) => {
                  const t = templates.find((x) => x.id === ev.target.value);
                  if (!t) return;
                  const row = newItem({ name: t.name, unit: t.unit ?? "", unit_price: formatSatang(t.unit_price_satang).replace(/,/g, "") });
                  setDoc((d) => {
                    // ถ้ามีแถวว่างอยู่แถวเดียว ให้แทนที่แถวนั้น
                    const onlyBlank = d.items.length === 1 && !d.items[0].name && !d.items[0].unit_price;
                    return { ...d, items: onlyBlank ? [row] : [...d.items, row] };
                  });
                }}
                className="min-h-11 rounded-xl border border-border bg-surface px-3"
              >
                <option value="">+ เลือกจากรายการใช้บ่อย</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({formatBaht(t.unit_price_satang)})
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>
      </section>

      {/* ส่วนลด ค่าส่ง ภาษี */}
      <Card className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="discount" className={labelClass}>
              ส่วนลด (บาท)
            </label>
            <input
              id="discount"
              inputMode="decimal"
              value={doc.discount}
              placeholder="0.00"
              onChange={(ev) => set("discount", ev.target.value)}
              className={`${inputClass} tabular`}
              aria-invalid={e.discount ? true : undefined}
            />
            <FieldError id="discount-error" message={e.discount} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="shipping" className={labelClass}>
              ค่าจัดส่ง (บาท)
            </label>
            <input
              id="shipping"
              inputMode="decimal"
              value={doc.shipping}
              placeholder="0.00"
              onChange={(ev) => set("shipping", ev.target.value)}
              className={`${inputClass} tabular`}
              aria-invalid={e.shipping ? true : undefined}
            />
            <FieldError id="shipping-error" message={e.shipping} />
          </div>
        </div>

        {vatRegistered ? (
          <fieldset className="space-y-2">
            <legend className={labelClass}>VAT 7%</legend>
            {(
              [
                ["none", "ไม่คิด VAT"],
                ["exclusive", "บวก VAT เพิ่มจากราคา"],
                ["inclusive", "ราคานี้รวม VAT แล้ว"],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className="flex min-h-11 items-center gap-3">
                <input
                  type="radio"
                  name="vat_mode"
                  checked={doc.vat_mode === value}
                  onChange={() => set("vat_mode", value)}
                  className="h-5 w-5 accent-[var(--primary)]"
                />
                {label}
              </label>
            ))}
          </fieldset>
        ) : (
          <p className="text-sm text-muted">
            ถ้าร้านจด VAT ไปเปิดใช้ได้ที่ <Link href="/settings/business" className="text-primary underline">ตั้งค่าร้าน</Link>
          </p>
        )}

        <div className="space-y-1.5">
          <label htmlFor="withholding" className={labelClass}>
            หัก ณ ที่จ่าย
          </label>
          <select
            id="withholding"
            value={doc.withholding_rate_bp}
            onChange={(ev) => set("withholding_rate_bp", Number(ev.target.value) as WithholdingRateBp)}
            className={inputClass}
          >
            <option value={0}>ไม่มี</option>
            <option value={100}>1%</option>
            <option value={300}>3%</option>
          </select>
          {businessKind === "freelancer" ? (
            <p className="text-sm text-muted">ใช้เมื่อลูกค้าเป็นบริษัทที่หักภาษีไว้ก่อนโอน</p>
          ) : null}
        </div>
      </Card>

      {/* สรุปยอด */}
      <Card className="space-y-2" aria-live="polite">
        {totals ? (
          <dl className="tabular space-y-1.5">
            <Row label="รวมรายการ" value={formatBaht(totals.subtotalSatang)} />
            {totals.discountSatang ? <Row label="ส่วนลด" value={`-${formatBaht(totals.discountSatang)}`} /> : null}
            {totals.shippingSatang ? <Row label="ค่าจัดส่ง" value={formatBaht(totals.shippingSatang)} /> : null}
            {totals.vatSatang ? (
              <>
                <Row label="ยอดก่อน VAT" value={formatBaht(totals.preVatSatang)} />
                <Row label="VAT 7%" value={formatBaht(totals.vatSatang)} />
              </>
            ) : null}
            <Row label="ยอดรวมทั้งสิ้น" value={formatBaht(totals.totalSatang)} strong={!totals.withholdingSatang} />
            {totals.withholdingSatang ? (
              <>
                <Row label={`หัก ณ ที่จ่าย ${doc.withholding_rate_bp / 100}%`} value={`-${formatBaht(totals.withholdingSatang)}`} />
                <Row label="ยอดสุทธิที่ต้องโอน" value={formatBaht(totals.netPayableSatang)} strong />
              </>
            ) : null}
          </dl>
        ) : (
          <p className="text-muted">กรอกจำนวนและราคาให้ครบ แล้วยอดรวมจะแสดงที่นี่</p>
        )}
      </Card>

      <div className="space-y-1.5">
        <label htmlFor="notes" className={labelClass}>
          หมายเหตุ <span className="font-normal text-muted">(ไม่บังคับ)</span>
        </label>
        <textarea
          id="notes"
          rows={3}
          maxLength={2000}
          value={doc.notes}
          onChange={(ev) => set("notes", ev.target.value)}
          placeholder="เช่น เงื่อนไขการชำระเงิน หรือข้อความขอบคุณ"
          className={`${inputClass} py-3`}
        />
      </div>

      <Button type="submit" size="lg" loading={pending}>
        {pending ? "กำลังบันทึก..." : isNew ? `บันทึก${DOCUMENT_TYPE_LABEL[doc.type]}` : "บันทึกการแก้ไข"}
      </Button>
    </form>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 ${strong ? "border-t border-border pt-2 text-lg font-bold" : ""}`}>
      <dt className={strong ? "" : "text-muted"}>{label}</dt>
      <dd className={strong ? "text-primary" : ""}>{value}</dd>
    </div>
  );
}
