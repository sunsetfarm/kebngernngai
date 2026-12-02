import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  BellRing,
  CheckCircle2,
  ChevronDown,
  FileText,
  LayoutDashboard,
  MessageCircle,
  QrCode,
  Receipt,
  Smartphone,
} from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { AppLogo } from "@/components/layout/logo";
import { SiteFooter } from "@/components/layout/site-footer";
import { APP_NAME, APP_TAGLINE } from "@/config/app";
import { PLANS } from "@/config/plans";
import { formatBaht } from "@/lib/money";

export const metadata: Metadata = {
  title: { absolute: `${APP_NAME} | ใบแจ้งหนี้ + QR พร้อมเพย์ ตามเก็บเงินลูกค้าง่ายๆ บนมือถือ` },
  description:
    "ออกใบเสนอราคา ใบแจ้งหนี้ ใบเสร็จ พร้อม QR พร้อมเพย์ ส่งลิงก์ให้ลูกค้าทาง LINE รู้ทันทีว่าใครยังไม่จ่าย มีข้อความทวงเงินแบบสุภาพ สำหรับแม่ค้าออนไลน์และฟรีแลนซ์ เริ่มใช้ฟรี",
  alternates: { canonical: "/" },
};

const PROBLEMS = [
  {
    icon: LayoutDashboard,
    pain: "จดยอดค้างในแชต ในสมุด แล้วลืม",
    fix: "หน้าแรกบอกทันทีว่าใครยังไม่จ่าย เท่าไร เลยกำหนดกี่วัน",
  },
  {
    icon: FileText,
    pain: "ทำใบเสนอราคา/ใบเสร็จใน Word หรือ Canva เสียเวลา",
    fix: "กรอกไม่กี่ช่อง ได้เอกสาร PDF ภาษาไทยสวยๆ คำนวณ VAT และหัก ณ ที่จ่ายให้",
  },
  {
    icon: MessageCircle,
    pain: "เกรงใจ ไม่กล้าทวงเงินลูกค้า",
    fix: "มีข้อความทวงเงิน 3 โทน เป็นกันเอง สุภาพ จริงจัง กดคัดลอกไปวางใน LINE ได้เลย",
  },
];

const STEPS = [
  { title: "สร้างใบแจ้งหนี้", text: "เลือกลูกค้า ใส่รายการ ระบบคำนวณยอดให้" },
  { title: "ส่งลิงก์ทาง LINE", text: "ลูกค้าเปิดดู สแกน QR พร้อมเพย์ ใส่ยอดให้แล้ว" },
  { title: "ลูกค้าแนบสลิป", text: "คุณกดยืนยันรับเงิน สถานะเปลี่ยนเป็น “จ่ายแล้ว” เอง" },
];

const FEATURES = [
  { icon: Receipt, text: "ใบเสนอราคา → ใบแจ้งหนี้ → ใบเสร็จ ต่อกันได้ในคลิกเดียว" },
  { icon: QrCode, text: "QR พร้อมเพย์ใส่ยอดค้างให้อัตโนมัติ เงินเข้าบัญชีคุณโดยตรง" },
  { icon: BellRing, text: "รู้เมื่อลูกค้าเปิดดูเอกสารและส่งสลิป" },
  { icon: Smartphone, text: "ออกแบบให้ใช้บนมือถือ ปุ่มใหญ่ กดง่าย" },
];

const SCREENS = [
  { src: "/screens/dashboard.webp", alt: "หน้าแรกแสดงยอดรับเงินเดือนนี้ ยอดค้าง และรายชื่อลูกค้าที่ยังไม่จ่าย", caption: "รู้ทันทีว่าใครยังไม่จ่าย" },
  { src: "/screens/customer.webp", alt: "หน้าที่ลูกค้าเปิดจากลิงก์ แสดงยอดที่ต้องชำระและใบแจ้งหนี้", caption: "ลูกค้าเปิดลิงก์ สแกนจ่ายได้เลย" },
  { src: "/screens/reminder.webp", alt: "หน้าสร้างข้อความทวงเงิน เลือกโทนข้อความได้", caption: "ทวงเงินแบบสุภาพ ไม่เสียความสัมพันธ์" },
];

const FAQ = [
  {
    q: "ลูกค้าต้องสมัครสมาชิกไหม",
    a: "ไม่ต้อง ลูกค้าเปิดลิงก์ที่คุณส่งให้ ดูเอกสาร สแกน QR และแนบสลิปได้เลย",
  },
  {
    q: "เงินเข้าบัญชีใคร",
    a: `เงินโอนเข้าบัญชีพร้อมเพย์ของคุณโดยตรง ${APP_NAME} ไม่ได้รับเงินแทน และไม่หักค่าธรรมเนียมจากยอดขาย`,
  },
  {
    q: "ระบบตรวจสลิปให้ไหม",
    a: "ยังไม่ได้เชื่อมกับธนาคาร คุณควรตรวจยอดในแอปธนาคารก่อนกด “ยืนยันรับเงินแล้ว” ทุกครั้ง",
  },
  {
    q: "ออกใบกำกับภาษีได้ไหม",
    a: `${APP_NAME} ไม่ใช่ระบบ e-Tax Invoice เอกสารที่ออกเป็นใบเสนอราคา ใบแจ้งหนี้ และใบเสร็จรับเงิน ไม่ใช่ใบกำกับภาษี`,
  },
  {
    q: "จ่ายค่า Pro ด้วยพร้อมเพย์ได้ไหม",
    a: "ได้ แบบจ่ายล่วงหน้ารายปี พร้อมเพย์ไม่มีการตัดเงินอัตโนมัติ ครบปีต้องสแกนจ่ายเองอีกครั้ง เราจะเตือนล่วงหน้า",
  },
  {
    q: "ถ้าเลิกใช้ Pro ข้อมูลหายไหม",
    a: "ไม่หาย บัญชีกลับเป็นแพ็กเกจฟรี เอกสารเดิมเปิดดูและดาวน์โหลดได้ตามปกติ และส่งออกข้อมูลทั้งหมดได้ทุกเมื่อ",
  },
];

export default function HomePage() {
  const free = PLANS.free.limits;
  return (
    <>
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
          <AppLogo />
          <Link href="/login" className="rounded-lg px-3 py-2 font-medium text-primary hover:bg-primary-soft">
            เข้าสู่ระบบ
          </Link>
        </div>
      </header>

      <main id="main" className="flex-1">
        <section className="mx-auto grid max-w-5xl items-center gap-10 px-5 py-12 md:grid-cols-2 md:py-16">
          <div className="space-y-6">
            <h1 className="text-3xl font-bold leading-snug md:text-4xl md:leading-snug">รู้ทันทีว่าใครยังไม่จ่ายเงินคุณ</h1>
            <p className="text-lg text-muted">
              {APP_TAGLINE} สำหรับแม่ค้าออนไลน์และฟรีแลนซ์ ส่งลิงก์ใบแจ้งหนี้พร้อม QR ทาง LINE ลูกค้าสแกนจ่ายและแนบสลิปได้ทันที
            </p>
            <div className="space-y-3 sm:max-w-xs">
              <ButtonLink href="/login" size="lg">
                เริ่มใช้ฟรี
              </ButtonLink>
              <p className="flex items-center gap-1 text-sm text-muted">
                <CheckCircle2 aria-hidden size={16} className="text-accent" /> ไม่ต้องใช้บัตรเครดิต สมัครด้วยอีเมลหรือ Google
              </p>
            </div>
          </div>
          <div className="mx-auto w-56 overflow-hidden rounded-[2rem] border-8 border-foreground/90 shadow-xl md:w-64">
            <Image src={SCREENS[0].src} alt={SCREENS[0].alt} width={720} height={1440} priority sizes="(min-width: 768px) 256px, 224px" />
          </div>
        </section>

        <section aria-labelledby="problems" className="bg-surface py-12">
          <div className="mx-auto max-w-5xl space-y-6 px-5">
            <h2 id="problems" className="text-2xl font-bold">
              ปัญหาที่เราช่วยแก้
            </h2>
            <ul className="grid gap-4 md:grid-cols-3">
              {PROBLEMS.map(({ icon: Icon, pain, fix }) => (
                <li key={pain} className="space-y-2 rounded-2xl border border-border p-5">
                  <Icon aria-hidden className="text-primary" size={28} />
                  <p className="text-muted line-through decoration-muted/50">{pain}</p>
                  <p className="font-semibold">{fix}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="how" className="mx-auto max-w-5xl space-y-6 px-5 py-12">
          <h2 id="how" className="text-2xl font-bold">
            เก็บเงินได้ใน 3 ขั้น
          </h2>
          <ol className="grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-4 rounded-2xl border border-border bg-surface p-5">
                <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
                  {i + 1}
                </span>
                <span>
                  <span className="block font-semibold">{s.title}</span>
                  <span className="text-muted">{s.text}</span>
                </span>
              </li>
            ))}
          </ol>
          <ul className="grid gap-3 pt-2 sm:grid-cols-2">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3">
                <Icon aria-hidden className="mt-0.5 shrink-0 text-accent" size={22} />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="screens" className="bg-surface py-12">
          <div className="mx-auto max-w-5xl space-y-6 px-5">
            <h2 id="screens" className="text-2xl font-bold">
              ตัวอย่างหน้าจอ
            </h2>
            <ul className="flex snap-x gap-5 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:overflow-visible">
              {SCREENS.map((s) => (
                <li key={s.src} className="w-56 shrink-0 snap-center space-y-3 md:w-auto">
                  <div className="overflow-hidden rounded-[1.5rem] border-[6px] border-foreground/90 shadow-lg">
                    <Image src={s.src} alt={s.alt} width={720} height={1440} sizes="(min-width: 768px) 30vw, 224px" />
                  </div>
                  <p className="text-center font-medium">{s.caption}</p>
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted">ภาพจากระบบจริงด้วยข้อมูลสมมติ</p>
          </div>
        </section>

        <section aria-labelledby="pricing" className="mx-auto max-w-5xl space-y-6 px-5 py-12">
          <h2 id="pricing" className="text-2xl font-bold">
            ราคา
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-4 rounded-2xl border border-border bg-surface p-6">
              <h3 className="text-xl font-bold">ฟรี</h3>
              <p className="text-3xl font-bold">{formatBaht(0)}</p>
              <ul className="space-y-2">
                <li className="flex gap-2"><CheckCircle2 aria-hidden size={20} className="shrink-0 text-accent" /> เอกสาร {free.documentsPerMonth} ฉบับต่อเดือน</li>
                <li className="flex gap-2"><CheckCircle2 aria-hidden size={20} className="shrink-0 text-accent" /> ลูกค้า {free.customers} ราย</li>
                <li className="flex gap-2"><CheckCircle2 aria-hidden size={20} className="shrink-0 text-accent" /> QR พร้อมเพย์ ลิงก์ให้ลูกค้า ข้อความทวงเงิน</li>
                <li className="flex gap-2 text-muted"><CheckCircle2 aria-hidden size={20} className="shrink-0" /> มีข้อความเล็กๆ ท้าย PDF</li>
              </ul>
              <ButtonLink href="/login" variant="secondary">
                เริ่มใช้ฟรี
              </ButtonLink>
            </div>
            <div className="space-y-4 rounded-2xl border-2 border-primary bg-surface p-6">
              <h3 className="text-xl font-bold">Pro</h3>
              <p>
                <span className="text-3xl font-bold">{formatBaht(PLANS.pro.priceMonthlySatang)}</span>
                <span className="text-muted">/เดือน</span>
                <span className="block text-muted">หรือ {formatBaht(PLANS.pro.priceYearlySatang)}/ปี</span>
              </p>
              <ul className="space-y-2">
                <li className="flex gap-2"><CheckCircle2 aria-hidden size={20} className="shrink-0 text-accent" /> เอกสารและลูกค้าไม่จำกัด</li>
                <li className="flex gap-2"><CheckCircle2 aria-hidden size={20} className="shrink-0 text-accent" /> PDF ไม่มีข้อความท้าย และแสดงโลโก้ร้าน</li>
                <li className="flex gap-2"><CheckCircle2 aria-hidden size={20} className="shrink-0 text-accent" /> สรุปรายรับสำหรับยื่นภาษี (PDF/CSV)</li>
              </ul>
              <p className="text-sm text-muted">
                จ่ายด้วยบัตร (ตัดอัตโนมัติ ยกเลิกได้ทุกเมื่อ) หรือพร้อมเพย์แบบจ่ายล่วงหน้ารายปี (ไม่มีการตัดเงินซ้ำ ต้องสแกนจ่ายเองทุกปี)
              </p>
              <ButtonLink href="/login">เริ่มใช้ แล้วอัปเกรดภายหลัง</ButtonLink>
            </div>
          </div>
        </section>

        <section aria-labelledby="faq" className="bg-surface py-12">
          <div className="mx-auto max-w-3xl space-y-4 px-5">
            <h2 id="faq" className="text-2xl font-bold">
              คำถามที่พบบ่อย
            </h2>
            {FAQ.map((f) => (
              <details key={f.q} className="group rounded-2xl border border-border p-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">
                  {f.q}
                  <ChevronDown aria-hidden size={20} className="shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-2 text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-5xl space-y-4 px-5 py-14 text-center">
          <h2 className="text-2xl font-bold">เริ่มเก็บเงินให้ครบตั้งแต่วันนี้</h2>
          <div className="mx-auto max-w-xs">
            <ButtonLink href="/login" size="lg">
              เริ่มใช้ฟรี
            </ButtonLink>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
