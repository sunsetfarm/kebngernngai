"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { TextAreaField, TextField } from "@/components/ui/field";
import { Alert } from "@/components/ui/card";
import { PromptPayQr } from "@/components/promptpay-qr";
import type { Business } from "@/lib/auth";
import type { FormState } from "@/lib/form-state";
import { saveBusinessSettings } from "../actions";

export function BusinessForm({ business }: { business: Business }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveBusinessSettings, {});
  const [pp, setPp] = useState(business.promptpay_id ?? "");
  const e = state.errors ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      {state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      <TextField id="name" label="ชื่อร้าน / ชื่อผู้ทำงาน" defaultValue={business.name} error={e.name} maxLength={120} />
      <fieldset className="space-y-2">
        <legend className="font-medium">ประเภท</legend>
        {(
          [
            ["seller", "พ่อค้าแม่ค้า"],
            ["freelancer", "ฟรีแลนซ์"],
          ] as const
        ).map(([v, label]) => (
          <label key={v} className="flex min-h-11 items-center gap-3">
            <input type="radio" name="kind" value={v} defaultChecked={business.kind === v} className="h-5 w-5 accent-[var(--primary)]" />
            {label}
          </label>
        ))}
      </fieldset>
      <TextField
        id="promptpay_id"
        label="หมายเลขพร้อมเพย์"
        inputMode="numeric"
        value={pp}
        onChange={(ev) => setPp(ev.target.value)}
        error={e.promptpay_id}
      />
      <PromptPayQr promptPayId={pp} amountSatang={100} size={160} />
      <TextAreaField id="address" label="ที่อยู่" optional defaultValue={business.address ?? ""} error={e.address} maxLength={500} />
      <TextField id="phone" label="เบอร์ติดต่อบนเอกสาร" optional type="tel" defaultValue={business.phone ?? ""} error={e.phone} />
      <TextField id="tax_id" label="เลขประจำตัวผู้เสียภาษี" optional inputMode="numeric" defaultValue={business.tax_id ?? ""} error={e.tax_id} />

      <label className="flex items-start gap-3 rounded-xl border border-border p-4">
        <input type="checkbox" name="vat_registered" defaultChecked={business.vat_registered} className="mt-1 h-5 w-5 shrink-0 accent-[var(--primary)]" />
        <span>
          <span className="block font-medium">ร้านจดทะเบียนภาษีมูลค่าเพิ่ม (VAT)</span>
          <span className="block text-sm text-muted">เปิดเพื่อให้เลือกคิด VAT 7% ในเอกสารได้</span>
        </span>
      </label>

      <fieldset className="space-y-3">
        <legend className="font-medium">ตัวอักษรนำหน้าเลขที่เอกสาร</legend>
        <p className="text-sm text-muted">เลขที่จะเป็นรูปแบบ ตัวอักษร-ปี พ.ศ.-ลำดับ เช่น INV-2569-0001</p>
        <div className="grid grid-cols-3 gap-2">
          <TextField id="number_prefix_quotation" label="ใบเสนอราคา" defaultValue={business.number_prefix_quotation} error={e.number_prefix_quotation} maxLength={8} autoCapitalize="characters" />
          <TextField id="number_prefix_invoice" label="ใบแจ้งหนี้" defaultValue={business.number_prefix_invoice} error={e.number_prefix_invoice} maxLength={8} autoCapitalize="characters" />
          <TextField id="number_prefix_receipt" label="ใบเสร็จ" defaultValue={business.number_prefix_receipt} error={e.number_prefix_receipt} maxLength={8} autoCapitalize="characters" />
        </div>
      </fieldset>

      <div className="space-y-2">
        <label htmlFor="logo" className="block font-medium">
          โลโก้ใหม่ <span className="text-sm font-normal text-muted">(PNG/JPG ไม่เกิน 2 MB, แสดงใน PDF เมื่อใช้แพ็กเกจ Pro)</span>
        </label>
        <input id="logo" name="logo" type="file" accept="image/png,image/jpeg,image/webp" className="block w-full text-sm" aria-describedby={e.logo ? "logo-error" : undefined} />
        {e.logo ? (
          <p id="logo-error" role="alert" className="text-sm font-medium text-danger">
            {e.logo}
          </p>
        ) : null}
        {business.logo_path ? (
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" name="remove_logo" className="h-5 w-5 accent-[var(--primary)]" /> ลบโลโก้เดิม
          </label>
        ) : null}
      </div>

      <Button type="submit" size="lg" loading={pending}>
        {pending ? "กำลังบันทึก..." : "บันทึก"}
      </Button>
    </form>
  );
}
