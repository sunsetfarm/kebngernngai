import { CheckCircle2, QrCode, Receipt, Smartphone } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { AppLogo } from "@/components/layout/logo";
import { APP_TAGLINE } from "@/config/app";

// หน้าแรกแบบย่อ (Landing page เต็มรูปแบบอยู่ในเฟส 6)
export default function HomePage() {
  const points = [
    { icon: Receipt, text: "ออกใบเสนอราคา ใบแจ้งหนี้ ใบเสร็จ ได้ในไม่กี่นาที" },
    { icon: QrCode, text: "มี QR พร้อมเพย์ใส่ยอดให้ลูกค้าสแกนจ่ายทันที" },
    { icon: Smartphone, text: "ใช้บนมือถือได้สบาย ไม่ต้องเปิดคอม" },
  ];
  return (
    <main id="main" className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-5 py-10">
      <AppLogo size="lg" />
      <div className="space-y-3">
        <h1 className="text-3xl font-bold leading-snug">รู้ทันทีว่าใครยังไม่จ่ายเงินคุณ</h1>
        <p className="text-lg text-muted">{APP_TAGLINE}</p>
      </div>
      <ul className="space-y-3">
        {points.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-start gap-3">
            <Icon aria-hidden className="mt-1 shrink-0 text-accent" size={22} />
            <span>{text}</span>
          </li>
        ))}
      </ul>
      <div className="space-y-3">
        <ButtonLink href="/login" size="lg">
          เริ่มใช้ฟรี
        </ButtonLink>
        <p className="flex items-center justify-center gap-1 text-sm text-muted">
          <CheckCircle2 aria-hidden size={16} /> ไม่ต้องใช้บัตรเครดิต
        </p>
      </div>
    </main>
  );
}
