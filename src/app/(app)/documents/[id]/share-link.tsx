"use client";

import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";

/** ลิงก์ให้ลูกค้า: คัดลอก / ส่งทาง LINE / แชร์ผ่านเมนูของมือถือ */
export function ShareLink({ url, message }: { url: string; message: string }) {
  const [copied, setCopied] = useState(false);
  const text = `${message}\n${url}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // เบราว์เซอร์บางตัวไม่อนุญาต clipboard: เลือกข้อความให้ผู้ใช้คัดลอกเอง
      const el = document.getElementById("public-link") as HTMLInputElement | null;
      el?.select();
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ text: message, url });
      } catch {
        /* ผู้ใช้ปิดเมนูแชร์ */
      }
    } else {
      await copy();
    }
  }

  return (
    <div className="space-y-3">
      <label htmlFor="public-link" className="sr-only">
        ลิงก์สำหรับลูกค้า
      </label>
      <input
        id="public-link"
        readOnly
        value={url}
        onFocus={(e) => e.currentTarget.select()}
        className="block w-full min-h-12 truncate rounded-xl border border-border bg-background px-4 text-sm"
      />
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="secondary" onClick={copy} aria-live="polite">
          {copied ? <Check aria-hidden size={18} /> : <Copy aria-hidden size={18} />}
          {copied ? "คัดลอกแล้ว" : "คัดลอกลิงก์"}
        </Button>
        <a
          href={`https://line.me/R/msg/text/?${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClass("secondary")}
        >
          ส่งทาง LINE
        </a>
        <Button type="button" variant="ghost" onClick={share} className="col-span-2">
          <Share2 aria-hidden size={18} /> แชร์ช่องทางอื่น
        </Button>
      </div>
    </div>
  );
}
