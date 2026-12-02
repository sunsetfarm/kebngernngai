# เก็บเงินง่าย

เว็บแอปสำหรับแม่ค้าออนไลน์และฟรีแลนซ์ไทย: ออกใบเสนอราคา/ใบแจ้งหนี้/ใบเสร็จ และตามเก็บเงินผ่าน PromptPay

> สถานะ: **เฟส 5** (ลูกค้า, เอกสาร, คำนวณยอด/VAT/หัก ณ ที่จ่าย, PDF ไทย, QR พร้อมเพย์, ลิงก์ให้ลูกค้า, ส่งสลิป, บันทึกรับเงิน, สถานะอัตโนมัติ, ประวัติเอกสาร, แดชบอร์ด, ข้อความทวงเงิน 3 โทน, สรุปรายรับสำหรับยื่นภาษี CSV/PDF, แพ็กเกจ Free/Pro + Stripe test mode)
> การตัดสินใจและเรื่องที่ต้องตรวจสอบอยู่ใน [DECISIONS.md](./DECISIONS.md)

## เทคโนโลยี
Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (Postgres, Auth, Storage, RLS) · Zod · Vitest · Playwright

## โครงสร้างโฟลเดอร์

```
src/
  app/
    page.tsx               หน้าแรก (ย่อ, landing เต็มอยู่ในเฟส 6)
    login/                 เข้าสู่ระบบ: magic link + Google
    auth/callback/         รับลิงก์จากอีเมล / Google แล้วสร้าง session
    auth/signout/          ออกจากระบบ (POST)
    onboarding/            ตั้งค่าร้าน 3 ขั้น + ตัวอย่าง QR
    (app)/                 หน้าภายในแอป (ต้อง login): dashboard, documents, customers, settings
    terms/, privacy/       ร่างข้อตกลงและนโยบาย
  components/              UI ใช้ซ้ำ (ปุ่ม, ช่องกรอก, การ์ด, QR, เมนู)
  config/
    app.ts                 ชื่อแอป (เปลี่ยนที่นี่ที่เดียว)
    plans.ts               ราคาและขีดจำกัดแพ็กเกจ (ไฟล์เดียว)
  lib/                     business logic แยกจาก UI (มี unit test คู่กันทุกไฟล์)
    money.ts               เงินเป็นสตางค์ + แสดงผล ฿1,250.00
    date-th.ts             วันที่ไทย ปี พ.ศ.
    thai-id.ts             ตรวจเบอร์มือถือ / เลข 13 หลัก
    promptpay.ts           สร้าง payload QR PromptPay
    auth.ts                Data Access Layer (ตรวจ login/ธุรกิจ)
    supabase/              Supabase client ฝั่ง server / browser / proxy
    validation/            Zod schema ใช้ทั้ง client และ server
  proxy.ts                 รีเฟรช session (Next 16 เรียก middleware ว่า proxy)
supabase/
  migrations/              schema, RLS, storage (ไฟล์ SQL)
  seed.sql                 ข้อมูลทดสอบ: ผู้ใช้ A และ B
tests/rls/                 test ว่าผู้ใช้ A ไม่เห็นข้อมูล B
e2e/                       Playwright เส้นทางหลักบนจอ 360px
```

## รันในเครื่อง

ต้องมี: Node.js 20.9+ และ Docker (สำหรับ Supabase ในเครื่อง)

```bash
npm install
npm run db:start              # เปิด Supabase ในเครื่อง (ครั้งแรกจะดาวน์โหลด image สักพัก)
npx supabase status           # ดู URL และ Publishable key
cp .env.example .env.local    # แล้วใส่ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY และ SUPABASE_SECRET_KEY จากคำสั่งด้านบน
npm run db:reset              # สร้างตารางตาม migrations + ใส่ข้อมูล seed
npm run dev                   # เปิด http://localhost:3000
```

### ลองใช้งานเอง (เฟส 1)
1. เปิด http://localhost:3000 กด "เริ่มใช้ฟรี"
2. กรอกอีเมลอะไรก็ได้ กด "รับลิงก์เข้าสู่ระบบ"
3. เปิดกล่องอีเมลทดสอบที่ http://127.0.0.1:54324 (Mailpit) แล้วกดลิงก์ในอีเมล
4. ทำ onboarding 3 ขั้น: ลองใส่เบอร์พร้อมเพย์ของคุณเอง แล้วสแกน QR ตัวอย่างด้วยแอปธนาคาร
   ควรเห็นชื่อบัญชีของคุณและยอด ฿1.00 (ไม่ต้องกดโอน)
5. ถึงหน้าแรก ลองเปิดเมนูล่าง และหน้า "ตั้งค่า" จะเห็น QR และปุ่มออกจากระบบ
6. ลองบนมือถือจริง: เปิดด้วย IP ของเครื่องในวง Wi-Fi เดียวกัน หรือใช้โหมดมือถือใน DevTools (360px)

### ลองรับเงินผ่านลิงก์ (เฟส 3)
1. สร้างใบแจ้งหนี้ แล้วกด "ส่งเอกสาร (สร้างลิงก์)" จะได้ลิงก์พร้อมปุ่มคัดลอก / ส่งทาง LINE
2. เปิดลิงก์ในหน้าต่างไม่ระบุตัวตน (เหมือนเป็นลูกค้า) จะเห็นยอด QR และฟอร์มส่งสลิป ลองแนบรูปอะไรก็ได้แล้วส่ง
3. กลับมาที่หน้าเอกสารของร้าน จะเห็น "ลูกค้าเปิดดูแล้ว" และสลิปรอตรวจ กด "ยืนยันรับเงินแล้ว" สถานะจะเปลี่ยนเอง
4. ลอง "บันทึกรับเงินเอง" ส่วนที่เหลือ และเปิด "ประวัติเอกสาร" ดูว่าใครทำอะไรเมื่อไร

### แดชบอร์ด ทวงเงิน และรายงาน (เฟส 4)
1. หน้าแรกจะเห็นยอดรับเดือนนี้ ยอดค้าง และรายชื่อ "ใครยังไม่จ่าย" กดปุ่ม "ทวง"
2. เลือกโทนข้อความและลงท้าย ค่ะ/ครับ กด "คัดลอกข้อความ" หรือ "เปิด LINE"
3. เมนู ตั้งค่า > สรุปยื่นภาษี (หรือการ์ดบนหน้าแรก) เลือกปี แล้วดาวน์โหลด PDF / CSV

### ทดสอบแพ็กเกจและ Stripe (เฟส 5, test mode เท่านั้น)
1. สมัคร [Stripe](https://dashboard.stripe.com) แล้วสลับเป็น **Test mode** คัดลอก Secret key (`sk_test_...`) ใส่ `STRIPE_SECRET_KEY` ใน `.env.local`
2. ติดตั้ง [Stripe CLI](https://docs.stripe.com/stripe-cli) แล้วรัน `stripe listen --forward-to localhost:3000/api/stripe/webhook`
   คัดลอก `whsec_...` ที่ได้ใส่ `STRIPE_WEBHOOK_SECRET` แล้วรีสตาร์ท `npm run dev`
3. เปิด ตั้งค่า > แพ็กเกจ เลือก "บัตรเครดิต/เดบิต รายเดือน" จ่ายด้วยบัตรทดสอบ `4242 4242 4242 4242` วันหมดอายุในอนาคต CVC อะไรก็ได้
4. กลับมาที่หน้าแพ็กเกจ จะเป็น Pro ลองกด "จัดการการชำระเงินและใบเสร็จ" เพื่อยกเลิก/ดูใบเสร็จ
5. ลองบัตรที่ตัดไม่ผ่าน `4000 0000 0000 0341` เพื่อดูแถบแจ้งเตือน "ตัดบัตรไม่สำเร็จ"

ไม่ตั้งค่า Stripe ก็ใช้แอปได้ แค่ปุ่มอัปเกรดจะถูกปิดไว้

ผู้ใช้ทดสอบใน seed: `shop-a@example.com` และ `freelance-b@example.com` (login ด้วย magic link ได้เลย)

## ทดสอบ

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm test            # unit test (เงิน วันที่ เลขพร้อมเพย์ QR validation)
npm run test:rls    # RLS: ต้อง db:start + db:reset ก่อน
npm run test:e2e    # Playwright: ต้อง db:start ก่อน (จะ build + start เว็บให้เอง)
```

ถ้า Playwright ดาวน์โหลด browser ไม่ได้ ใช้ Chrome ในเครื่องแทน:
`PLAYWRIGHT_CHROME_PATH=/path/to/chrome npm run test:e2e`

## ตั้งค่า Google login

1. Google Cloud Console > APIs & Services > Credentials > Create OAuth client ID (Web application)
2. Authorized redirect URI:
   - ในเครื่อง: `http://127.0.0.1:54321/auth/v1/callback`
   - Supabase cloud: `https://<project-ref>.supabase.co/auth/v1/callback`
3. ใส่ `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` และ `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` ใน `.env`
   แล้วเปลี่ยน `"enabled": true` ใต้ `auth.external.google` ใน `supabase/config.jsonc` แล้ว `npx supabase stop && npm run db:start`
4. บน Supabase cloud ตั้งที่ Dashboard > Authentication > Providers > Google

## Deploy
ขั้นตอน deploy ขึ้น Vercel + Supabase cloud แบบละเอียดจะเขียนในเฟส 6
