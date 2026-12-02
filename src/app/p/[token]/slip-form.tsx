"use client";

import { useActionState, useState } from "react";
import { CheckCircle2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Alert } from "@/components/ui/card";
import { formatSatang } from "@/lib/money";
import { submitSlip, type SlipState } from "./actions";

export function SlipForm({ token, outstandingSatang }: { token: string; outstandingSatang: number }) {
  const [state, action, pending] = useActionState<SlipState, FormData>(submitSlip, {});
  const [fileName, setFileName] = useState<string | null>(null);
  const e = state.errors ?? {};

  if (state.ok) {
    return (
      <div className="flex flex-col items-center gap-2 text-center" role="status">
        <CheckCircle2 aria-hidden className="text-accent" size={44} />
        <p className="text-lg font-semibold">ส่งสลิปเรียบร้อย</p>
        <p className="text-muted">ร้านจะตรวจสอบและยืนยันการรับเงินให้ ขอบคุณค่ะ</p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="token" value={token} />
      {state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      <TextField
        id="amount"
        label="ยอดที่โอน (บาท)"
        inputMode="decimal"
        defaultValue={formatSatang(outstandingSatang).replace(/,/g, "")}
        error={e.amount}
      />
      <div className="space-y-1.5">
        <span className="block font-medium">รูปสลิป</span>
        <label
          htmlFor="slip"
          className="relative flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-border bg-surface px-4 has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ring"
        >
          <Upload aria-hidden className="text-primary" />
          <span className="min-w-0 flex-1 truncate">{fileName ?? "เลือกรูปสลิป (JPG, PNG หรือ PDF ไม่เกิน 5 MB)"}</span>
          <input
            id="slip"
            name="slip"
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            className="sr-only"
            aria-describedby={e.slip ? "slip-error" : undefined}
            onChange={(ev) => setFileName(ev.target.files?.[0]?.name ?? null)}
          />
        </label>
        {e.slip ? (
          <p id="slip-error" role="alert" className="text-sm font-medium text-danger">
            {e.slip}
          </p>
        ) : null}
      </div>
      <TextField id="note" label="ข้อความถึงร้าน" optional maxLength={500} error={e.note} />
      <Button type="submit" size="lg" loading={pending}>
        {pending ? "กำลังส่ง..." : "ส่งสลิป"}
      </Button>
    </form>
  );
}
