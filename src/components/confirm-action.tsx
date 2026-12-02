"use client";

import { useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

function SubmitButton({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="danger" loading={pending}>
      {children}
    </Button>
  );
}

/** ปุ่มทำรายการที่ย้อนกลับยาก: กด 2 จังหวะ (ไม่ใช้ dialog ของ browser) */
export function ConfirmAction({
  action,
  fields,
  label,
  question,
  confirmLabel,
  className = "",
}: {
  action: (fd: FormData) => Promise<void>;
  fields: Record<string, string>;
  label: ReactNode;
  question: ReactNode;
  confirmLabel: string;
  className?: string;
}) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <Button type="button" variant="ghost" className={`text-danger ${className}`} onClick={() => setConfirming(true)}>
        {label}
      </Button>
    );
  }
  return (
    <form action={action} className="space-y-3 rounded-xl border border-danger/40 bg-danger-soft p-4">
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <p>{question}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={() => setConfirming(false)}>
          ไม่ใช่
        </Button>
        <SubmitButton>{confirmLabel}</SubmitButton>
      </div>
    </form>
  );
}
