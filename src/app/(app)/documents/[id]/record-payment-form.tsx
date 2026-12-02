"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FieldShell, TextField } from "@/components/ui/field";
import { Alert } from "@/components/ui/card";
import { formatSatang } from "@/lib/money";
import type { FormState } from "@/lib/form-state";
import { recordPayment } from "../payment-actions";

const METHODS = [
  ["transfer", "โอนเงิน"],
  ["promptpay", "พร้อมเพย์"],
  ["cash", "เงินสด"],
  ["other", "อื่นๆ"],
] as const;

export function RecordPaymentForm({ id, outstandingSatang, today }: { id: string; outstandingSatang: number; today: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(recordPayment, {});
  const e = state.errors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="id" value={id} />
      {state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      <TextField
        id="amount"
        label="ยอดที่ได้รับ (บาท)"
        inputMode="decimal"
        defaultValue={formatSatang(outstandingSatang).replace(/,/g, "")}
        error={e.amount}
      />
      <FieldShell id="method" label="ช่องทาง" error={e.method}>
        <select
          id="method"
          name="method"
          defaultValue="transfer"
          className="block w-full min-h-12 rounded-xl border border-border bg-surface px-4 text-base"
        >
          {METHODS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </FieldShell>
      <TextField id="paid_on" label="วันที่ได้รับ" type="date" defaultValue={today} max={today} error={e.paid_on} />
      <TextField id="note" label="หมายเหตุ" optional maxLength={1000} error={e.note} />
      <Button type="submit" loading={pending} className="w-full">
        {pending ? "กำลังบันทึก..." : "บันทึกรับเงิน"}
      </Button>
    </form>
  );
}
