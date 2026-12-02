"use client";

import { useActionState, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Alert } from "@/components/ui/card";
import type { FormState } from "@/lib/form-state";
import { deleteMyAccount } from "./actions";

export function DeleteAccountForm({ confirmText }: { confirmText: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(deleteMyAccount, {});
  if (!open) {
    return (
      <Button type="button" variant="danger" onClick={() => setOpen(true)} className="w-full">
        <Trash2 aria-hidden size={18} /> ลบบัญชีและข้อมูลทั้งหมด
      </Button>
    );
  }
  return (
    <form action={action} className="space-y-3 rounded-xl border border-danger/40 bg-danger-soft p-4">
      <p className="font-semibold">ลบแล้วกู้คืนไม่ได้</p>
      <ul className="ml-5 list-disc space-y-1 text-sm">
        <li>ลูกค้า เอกสาร การรับเงิน สลิป และโลโก้ จะถูกลบทั้งหมด</li>
        <li>ลิงก์ที่เคยส่งให้ลูกค้าจะเปิดไม่ได้</li>
        <li>ถ้ามีแพ็กเกจ Pro ที่ตัดบัตรอยู่ จะถูกยกเลิกทันที (ไม่มีการคืนเงินส่วนที่เหลือ)</li>
      </ul>
      {state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      <TextField
        id="confirm"
        label={`พิมพ์ "${confirmText}" เพื่อยืนยัน`}
        autoComplete="off"
        error={state.errors?.confirm}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
          ยกเลิก
        </Button>
        <Button type="submit" variant="danger" loading={pending}>
          ลบถาวร
        </Button>
      </div>
    </form>
  );
}
