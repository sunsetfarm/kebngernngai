"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";
import {
  buildReminder,
  PARTICLES,
  REMINDER_TONES,
  TONE_LABEL,
  type Particle,
  type ReminderInput,
  type ReminderTone,
} from "@/lib/reminders/message";
import { logReminderCopied } from "../../payment-actions";

export function ReminderComposer({
  documentId,
  input,
  initialTone,
}: {
  documentId: string;
  input: Omit<ReminderInput, "tone" | "particle">;
  initialTone: ReminderTone;
}) {
  const [tone, setTone] = useState<ReminderTone>(initialTone);
  const [particle, setParticle] = useState<Particle>("ค่ะ");
  const [text, setText] = useState(() => buildReminder({ ...input, tone: initialTone, particle: "ค่ะ" }));
  const [copied, setCopied] = useState(false);

  function regenerate(nextTone: ReminderTone, nextParticle: Particle) {
    setTone(nextTone);
    setParticle(nextParticle);
    setText(buildReminder({ ...input, tone: nextTone, particle: nextParticle }));
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      (document.getElementById("reminder-text") as HTMLTextAreaElement | null)?.select();
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    void logReminderCopied(documentId, tone);
  }

  return (
    <div className="space-y-5">
      <fieldset className="space-y-2">
        <legend className="font-medium">โทนข้อความ</legend>
        <div className="grid grid-cols-3 gap-2">
          {REMINDER_TONES.map((t) => (
            <label
              key={t}
              className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface px-2 text-center has-[:checked]:border-primary has-[:checked]:bg-primary-soft has-[:checked]:font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ring"
            >
              <input
                type="radio"
                name="tone"
                value={t}
                checked={tone === t}
                onChange={() => regenerate(t, particle)}
                className="sr-only"
              />
              {TONE_LABEL[t]}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="font-medium">ลงท้ายด้วย</legend>
        <div className="flex gap-2">
          {PARTICLES.map((p) => (
            <label
              key={p}
              className="flex min-h-12 flex-1 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface has-[:checked]:border-primary has-[:checked]:bg-primary-soft has-[:checked]:font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ring"
            >
              <input
                type="radio"
                name="particle"
                value={p}
                checked={particle === p}
                onChange={() => regenerate(tone, p)}
                className="sr-only"
              />
              {p}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <label htmlFor="reminder-text" className="block font-medium">
          ข้อความ (แก้ไขได้ก่อนส่ง)
        </label>
        <textarea
          id="reminder-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={12}
          className="block w-full rounded-xl border border-border bg-surface px-4 py-3 text-base leading-relaxed"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button type="button" onClick={copy} aria-live="polite" className="min-h-12">
          {copied ? <Check aria-hidden size={18} /> : <Copy aria-hidden size={18} />}
          {copied ? "คัดลอกแล้ว" : "คัดลอกข้อความ"}
        </Button>
        <a
          href={`https://line.me/R/msg/text/?${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => void logReminderCopied(documentId, tone)}
          className={buttonClass("secondary", "md", "min-h-12")}
        >
          เปิด LINE
        </a>
      </div>
    </div>
  );
}
