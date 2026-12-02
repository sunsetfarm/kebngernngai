"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextAreaField, TextField } from "@/components/ui/field";
import { Alert } from "@/components/ui/card";
import type { FormState } from "@/lib/form-state";
import type { Customer } from "@/lib/data/customers";
import { saveCustomer } from "./actions";

export function CustomerForm({ customer, returnTo }: { customer?: Customer; returnTo?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveCustomer, {});
  const e = state.errors ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      {customer ? <input type="hidden" name="id" value={customer.id} /> : null}
      {returnTo ? <input type="hidden" name="returnTo" value={returnTo} /> : null}
      {state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      <TextField id="name" label="ชื่อลูกค้า" defaultValue={customer?.name} error={e.name} required maxLength={200} autoComplete="off" />
      <TextField id="phone" label="เบอร์โทร" optional type="tel" inputMode="tel" defaultValue={customer?.phone ?? ""} error={e.phone} />
      <TextField id="line_id" label="LINE ID" optional defaultValue={customer?.line_id ?? ""} error={e.line_id} autoCapitalize="off" />
      <TextField id="email" label="อีเมล" optional type="email" inputMode="email" defaultValue={customer?.email ?? ""} error={e.email} />
      <TextAreaField id="address" label="ที่อยู่" optional defaultValue={customer?.address ?? ""} error={e.address} maxLength={500} />
      <TextField
        id="tax_id"
        label="เลขประจำตัวผู้เสียภาษี"
        optional
        inputMode="numeric"
        defaultValue={customer?.tax_id ?? ""}
        error={e.tax_id}
        hint="ใส่เมื่อลูกค้าเป็นบริษัทหรือขอใบเสร็จในนามนิติบุคคล"
      />
      <TextAreaField id="note" label="โน้ต" optional defaultValue={customer?.note ?? ""} error={e.note} maxLength={2000} />
      <Button type="submit" size="lg" loading={pending}>
        {pending ? "กำลังบันทึก..." : "บันทึก"}
      </Button>
    </form>
  );
}
