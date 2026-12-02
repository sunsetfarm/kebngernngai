"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { ArrowLeft, Briefcase, Check, ImagePlus, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextAreaField, TextField } from "@/components/ui/field";
import { Alert } from "@/components/ui/card";
import { PromptPayQr } from "@/components/promptpay-qr";
import { parsePromptPayId } from "@/lib/thai-id";
import {
  fieldErrors,
  onboardingStep1Schema,
  onboardingStep2Schema,
  onboardingStep3Schema,
  validateLogo,
} from "@/lib/validation/onboarding";
import { saveOnboarding, type OnboardingState } from "./actions";

const STEPS = ["ชื่อร้าน", "ประเภท", "รับเงิน"] as const;

export interface OnboardingDefaults {
  name: string;
  kind: "seller" | "freelancer" | "";
  promptpayId: string;
  address: string;
  taxId: string;
}

export function OnboardingWizard({ defaults }: { defaults: OnboardingDefaults }) {
  const [state, formAction, pending] = useActionState<OnboardingState, FormData>(saveOnboarding, {});
  const [step, setStep] = useState(0);
  const [kind, setKind] = useState(defaults.kind);
  const [promptpayId, setPromptpayId] = useState(defaults.promptpayId);
  const [name, setName] = useState(defaults.name);
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [logoName, setLogoName] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const errors = { ...state.errors, ...localErrors };

  function validateStep(index: number): boolean {
    const fd = new FormData(formRef.current!);
    const schemas = [
      () => onboardingStep1Schema.safeParse({ name: fd.get("name"), acceptTerms: fd.get("acceptTerms") === "on" }),
      () => onboardingStep2Schema.safeParse({ kind: fd.get("kind") ?? "" }),
      () =>
        onboardingStep3Schema.safeParse({
          promptpayId: fd.get("promptpayId"),
          address: fd.get("address"),
          taxId: fd.get("taxId"),
        }),
    ];
    const result = schemas[index]();
    const errs = result.success ? {} : fieldErrors(result.error);
    if (index === 2) {
      const logo = fd.get("logo");
      if (logo instanceof File && logo.size > 0) {
        const logoError = validateLogo(logo);
        if (logoError) errs.logo = logoError;
      }
    }
    setLocalErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function next() {
    if (validateStep(step)) setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }

  // ถ้า server ตอบ error ของช่องในขั้นก่อนหน้า ให้กลับไปขั้นนั้น
  const serverErrorStep = state.errors
    ? state.errors.name || state.errors.acceptTerms
      ? 0
      : state.errors.kind
        ? 1
        : null
    : null;
  const currentStep = serverErrorStep !== null && serverErrorStep < step && !pending ? serverErrorStep : step;

  const ppValid = parsePromptPayId(promptpayId).ok;

  return (
    <div className="space-y-6">
      <ol className="flex gap-2" aria-label="ขั้นตอนการตั้งค่า">
        {STEPS.map((label, i) => (
          <li key={label} className="flex-1" aria-current={i === currentStep ? "step" : undefined}>
            <div className={`h-1.5 rounded-full ${i <= currentStep ? "bg-primary" : "bg-border"}`} />
            <span className={`mt-1 block text-sm ${i === currentStep ? "font-semibold text-foreground" : "text-muted"}`}>
              {i + 1}. {label}
            </span>
          </li>
        ))}
      </ol>

      {state.message ? <Alert tone="danger">{state.message}</Alert> : null}

      <form
        ref={formRef}
        action={formAction}
        noValidate
        onSubmit={(e) => {
          if (!validateStep(2)) e.preventDefault();
        }}
        className="space-y-6"
      >
        {/* ขั้นที่ 1 */}
        <fieldset hidden={currentStep !== 0} className="min-w-0 space-y-5">
          <legend className="mb-4 text-xl font-semibold">ร้านหรือชื่อของคุณคืออะไร</legend>
          <TextField
            id="name"
            label="ชื่อร้าน / ชื่อผู้ทำงาน"
            placeholder="เช่น ร้านขนมแม่มาลี หรือ สมชาย ดีไซน์"
            autoComplete="organization"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            error={errors.name}
            hint="ชื่อนี้จะแสดงบนใบแจ้งหนี้และใบเสร็จ"
          />
          <div className="space-y-1">
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                name="acceptTerms"
                className="mt-1 h-5 w-5 shrink-0 accent-[var(--primary)]"
                aria-invalid={errors.acceptTerms ? true : undefined}
                aria-describedby={errors.acceptTerms ? "acceptTerms-error" : undefined}
              />
              <span>
                ฉันยอมรับ{" "}
                <Link href="/terms" target="_blank" className="font-medium text-primary underline">
                  ข้อตกลงการใช้งาน
                </Link>{" "}
                และ{" "}
                <Link href="/privacy" target="_blank" className="font-medium text-primary underline">
                  นโยบายความเป็นส่วนตัว
                </Link>{" "}
                และยินยอมให้เก็บข้อมูลเพื่อใช้ให้บริการ
              </span>
            </label>
            {errors.acceptTerms ? (
              <p id="acceptTerms-error" role="alert" className="text-sm font-medium text-danger">
                {errors.acceptTerms}
              </p>
            ) : null}
          </div>
        </fieldset>

        {/* ขั้นที่ 2 */}
        <fieldset hidden={currentStep !== 1} className="min-w-0 space-y-4">
          <legend className="mb-4 text-xl font-semibold">คุณทำงานแบบไหน</legend>
          {(
            [
              { value: "seller", icon: Store, title: "พ่อค้าแม่ค้า", desc: "ขายของออนไลน์ผ่าน LINE, Facebook, TikTok" },
              { value: "freelancer", icon: Briefcase, title: "ฟรีแลนซ์", desc: "รับงานบริการ เช่น ออกแบบ ถ่ายภาพ สอนพิเศษ" },
            ] as const
          ).map(({ value, icon: Icon, title, desc }) => (
            <label
              key={value}
              className={`flex min-h-20 cursor-pointer items-center gap-4 rounded-2xl border-2 bg-surface p-4 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ring ${
                kind === value ? "border-primary bg-primary-soft" : "border-border"
              }`}
            >
              <input
                type="radio"
                name="kind"
                value={value}
                checked={kind === value}
                onChange={() => setKind(value)}
                className="sr-only"
              />
              <Icon aria-hidden className="shrink-0 text-primary" size={28} />
              <span className="flex-1">
                <span className="block font-semibold">{title}</span>
                <span className="block text-sm text-muted">{desc}</span>
              </span>
              {kind === value ? <Check aria-hidden className="text-primary" /> : null}
            </label>
          ))}
          {errors.kind ? (
            <p role="alert" className="text-sm font-medium text-danger">
              {errors.kind}
            </p>
          ) : null}
        </fieldset>

        {/* ขั้นที่ 3 */}
        <fieldset hidden={currentStep !== 2} className="min-w-0 space-y-5">
          <legend className="mb-4 text-xl font-semibold">รับเงินผ่านพร้อมเพย์</legend>
          <TextField
            id="promptpayId"
            label="หมายเลขพร้อมเพย์"
            inputMode="numeric"
            autoComplete="off"
            placeholder="เบอร์มือถือ หรือเลขบัตรประชาชน 13 หลัก"
            value={promptpayId}
            onChange={(e) => setPromptpayId(e.target.value)}
            error={errors.promptpayId}
            hint="ใช้เบอร์มือถือหรือเลขที่ผูกพร้อมเพย์ไว้กับบัญชีธนาคารของคุณ"
          />

          <div className="space-y-2">
            <p className="font-medium">ตัวอย่าง QR ของคุณ</p>
            <PromptPayQr promptPayId={promptpayId} accountName={name || undefined} amountSatang={ppValid ? 100 : undefined} />
            {ppValid ? (
              <p className="text-sm text-muted">
                ลองเปิดแอปธนาคารแล้วสแกนดู ควรเห็นชื่อบัญชีของคุณและยอด ฿1.00 (แค่ตรวจว่าถูกต้อง ไม่ต้องกดโอนจริง)
              </p>
            ) : null}
          </div>

          <TextAreaField
            id="address"
            label="ที่อยู่สำหรับออกเอกสาร"
            optional
            defaultValue={defaults.address}
            maxLength={500}
            error={errors.address}
            autoComplete="street-address"
          />
          <TextField
            id="taxId"
            label="เลขประจำตัวผู้เสียภาษี"
            optional
            inputMode="numeric"
            defaultValue={defaults.taxId}
            maxLength={17}
            error={errors.taxId}
            hint="13 หลัก ใส่เมื่อต้องการให้แสดงบนเอกสาร"
          />

          <div className="space-y-1.5">
            <span className="block font-medium">
              โลโก้ <span className="text-sm font-normal text-muted">(ไม่บังคับ)</span>
            </span>
            <label
              htmlFor="logo"
              className="relative flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-border bg-surface px-4 has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ring"
            >
              <ImagePlus aria-hidden className="text-primary" />
              <span className="min-w-0 flex-1 truncate">{logoName ?? "เลือกรูปโลโก้ (PNG, JPG, WEBP ไม่เกิน 2 MB)"}</span>
              <input
                id="logo"
                name="logo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                aria-describedby={errors.logo ? "logo-error" : undefined}
                onChange={(e) => setLogoName(e.target.files?.[0]?.name ?? null)}
              />
            </label>
            {errors.logo ? (
              <p id="logo-error" role="alert" className="text-sm font-medium text-danger">
                {errors.logo}
              </p>
            ) : null}
          </div>
        </fieldset>

        <div className="flex gap-3">
          {currentStep > 0 ? (
            <Button
              type="button"
              variant="secondary"
              className="min-h-13 px-4"
              onClick={() => {
                setLocalErrors({});
                setStep(currentStep - 1);
              }}
            >
              <ArrowLeft aria-hidden size={20} />
              <span className="sr-only sm:not-sr-only">ย้อนกลับ</span>
            </Button>
          ) : null}
          {currentStep < STEPS.length - 1 ? (
            <Button key="next" type="button" size="lg" className="flex-1" onClick={next}>
              ถัดไป
            </Button>
          ) : (
            // key แยกปุ่ม กัน React ใช้ DOM เดิมแล้วเปลี่ยนเป็น submit ระหว่างคลิก "ถัดไป"
            <Button key="submit" type="submit" size="lg" className="flex-1" loading={pending}>
              {pending ? "กำลังบันทึก..." : "เริ่มใช้งาน"}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
