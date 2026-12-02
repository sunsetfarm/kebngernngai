"use client";

import { useMemo } from "react";
import QRCode from "qrcode";
import { buildPromptPayPayload } from "@/lib/promptpay";
import { formatBaht } from "@/lib/money";
import { formatPromptPayId } from "@/lib/thai-id";

/** สร้าง path ของ QR (สี่เหลี่ยมทีละช่อง) แบบ synchronous ไม่ต้องใช้ effect หรือ innerHTML */
function qrPath(payload: string): { size: number; d: string } {
  const qr = QRCode.create(payload, { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  let d = "";
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (qr.modules.get(r, c)) d += `M${c} ${r}h1v1h-1z`;
    }
  }
  return { size, d };
}

/**
 * แสดง QR PromptPay จากหมายเลขและยอด (สตางค์)
 * ถ้าหมายเลขยังไม่ถูกต้องจะแสดงกรอบว่างพร้อมคำแนะนำ
 */
export function PromptPayQr({
  promptPayId,
  amountSatang,
  accountName,
  size = 220,
}: {
  promptPayId: string;
  amountSatang?: number;
  accountName?: string;
  size?: number;
}) {
  const qr = useMemo(() => {
    try {
      return qrPath(buildPromptPayPayload(promptPayId, amountSatang));
    } catch {
      return null;
    }
  }, [promptPayId, amountSatang]);

  return (
    <figure className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-white p-4 text-slate-900">
      <div className="rounded-md bg-[#113566] px-3 py-1 text-sm font-semibold tracking-wide text-white">PromptPay</div>
      {qr ? (
        <svg
          role="img"
          aria-label="QR พร้อมเพย์สำหรับสแกนจ่าย"
          width={size}
          height={size}
          viewBox={`-2 -2 ${qr.size + 4} ${qr.size + 4}`}
          shapeRendering="crispEdges"
        >
          <rect x={-2} y={-2} width={qr.size + 4} height={qr.size + 4} fill="#fff" />
          <path d={qr.d} fill="#000" />
        </svg>
      ) : (
        <div
          style={{ width: size, height: size }}
          className="flex items-center justify-center rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-600"
        >
          กรอกหมายเลขพร้อมเพย์ให้ถูกต้อง แล้ว QR จะขึ้นที่นี่
        </div>
      )}
      <figcaption className="text-center text-sm">
        {accountName ? <div className="font-semibold">{accountName}</div> : null}
        {qr ? <div className="tabular text-slate-600">{formatPromptPayId(promptPayId)}</div> : null}
        {amountSatang ? <div className="tabular text-base font-semibold">{formatBaht(amountSatang)}</div> : null}
      </figcaption>
    </figure>
  );
}
