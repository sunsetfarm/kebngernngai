-- =============================================================
-- Seed สำหรับทดสอบในเครื่องเท่านั้น (ห้ามรันบน production)
-- ผู้ใช้ทดสอบ 2 คน: A (ร้านค้า) และ B (ฟรีแลนซ์) เพื่อทดสอบการแยกข้อมูล
-- login ในเครื่องด้วย magic link ที่อีเมลเหล่านี้ แล้วเปิดดูอีเมลใน Mailpit
-- =============================================================

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                        confirmation_token, recovery_token, email_change, email_change_token_new)
values
  ('aaaaaaaa-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated',
   'authenticated', 'shop-a@example.com', '', now(),
   '{"provider":"email","providers":["email"]}', '{"full_name":"แม่ค้า เอ"}', now(), now(), '', '', '', ''),
  ('bbbbbbbb-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated',
   'authenticated', 'freelance-b@example.com', '', now(),
   '{"provider":"email","providers":["email"]}', '{"full_name":"ฟรีแลนซ์ บี"}', now(), now(), '', '', '', '')
on conflict (id) do nothing;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values
  (gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001',
   '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","email":"shop-a@example.com"}', 'email', now(), now(), now()),
  (gen_random_uuid(), 'bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000002',
   '{"sub":"bbbbbbbb-0000-4000-8000-000000000002","email":"freelance-b@example.com"}', 'email', now(), now(), now())
on conflict do nothing;

update public.profiles set terms_accepted_at = now(), privacy_accepted_at = now()
where id in ('aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002');

-- เลขพร้อมเพย์/เลขผู้เสียภาษีในนี้เป็นเลขสมมติ
insert into public.businesses (id, owner_id, name, kind, promptpay_id, promptpay_type, address, onboarded_at)
values
  ('a0000000-0000-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-000000000001',
   'ร้านขนมแม่เอ', 'seller', '0812345678', 'phone', '99 ถ.ตัวอย่าง เขตตัวอย่าง กรุงเทพฯ 10000', now()),
  ('b0000000-0000-4000-8000-00000000000b', 'bbbbbbbb-0000-4000-8000-000000000002',
   'บี ดีไซน์ สตูดิโอ', 'freelancer', '1234567890121', 'national_id', null, now())
on conflict do nothing;

insert into public.customers (id, business_id, name, phone, line_id, note)
values
  ('c0000000-0000-4000-8000-0000000000a1', 'a0000000-0000-4000-8000-00000000000a', 'คุณสมใจ', '0899999999', 'somjai', 'ลูกค้าประจำ'),
  ('c0000000-0000-4000-8000-0000000000a2', 'a0000000-0000-4000-8000-00000000000a', 'คุณมานะ', null, 'mana.shop', null),
  ('c0000000-0000-4000-8000-0000000000b1', 'b0000000-0000-4000-8000-00000000000b', 'บริษัท ตัวอย่าง จำกัด', '021234567', null, 'ลูกค้านิติบุคคล หัก ณ ที่จ่าย 3%')
on conflict do nothing;

insert into public.documents (id, business_id, customer_id, type, status, number, issue_date, due_date,
                              subtotal_satang, total_satang)
values
  ('d0000000-0000-4000-8000-0000000000a1', 'a0000000-0000-4000-8000-00000000000a',
   'c0000000-0000-4000-8000-0000000000a1', 'invoice', 'sent', 'INV-2569-0001', '2026-11-20', '2026-11-27',
   125000, 125000),
  ('d0000000-0000-4000-8000-0000000000b1', 'b0000000-0000-4000-8000-00000000000b',
   'c0000000-0000-4000-8000-0000000000b1', 'quotation', 'draft', 'QT-2569-0001', '2026-12-01', null,
   1500000, 1500000)
on conflict do nothing;

insert into public.document_items (document_id, business_id, position, name, quantity, unit, unit_price_satang, amount_satang)
values
  ('d0000000-0000-4000-8000-0000000000a1', 'a0000000-0000-4000-8000-00000000000a', 0, 'บราวนี่กล่องใหญ่', 5, 'กล่อง', 25000, 125000),
  ('d0000000-0000-4000-8000-0000000000b1', 'b0000000-0000-4000-8000-00000000000b', 0, 'ออกแบบโลโก้', 1, 'งาน', 1500000, 1500000);

insert into public.item_templates (business_id, name, unit, unit_price_satang)
values
  ('a0000000-0000-4000-8000-00000000000a', 'บราวนี่กล่องใหญ่', 'กล่อง', 25000),
  ('b0000000-0000-4000-8000-00000000000b', 'ออกแบบโลโก้', 'งาน', 1500000);

-- ตัวนับเลขที่เอกสารให้ตรงกับเอกสารตัวอย่างด้านบน
insert into public.document_counters (business_id, type, year, last_value)
values
  ('a0000000-0000-4000-8000-00000000000a', 'invoice', 2569, 1),
  ('b0000000-0000-4000-8000-00000000000b', 'quotation', 2569, 1)
on conflict do nothing;

-- ร้านในไบโอตัวอย่าง (เฟส 7): เปิดที่ http://localhost:3000/@freelance-b
insert into public.stores (id, business_id, username, display_name, bio, social_links, theme, is_published)
values (
  'e0000000-0000-4000-8000-0000000000b1', 'b0000000-0000-4000-8000-00000000000b', 'freelance-b', 'บี ดีไซน์',
  'รับออกแบบโลโก้ แบรนด์ และงานกราฟิกสำหรับร้านออนไลน์',
  '[{"platform":"facebook","url":"https://facebook.com/example"},{"platform":"line","url":"https://line.me/ti/p/example"}]',
  'classic', true
);

insert into public.store_blocks (store_id, business_id, type, position, config)
values
  ('e0000000-0000-4000-8000-0000000000b1', 'b0000000-0000-4000-8000-00000000000b', 'text', 0,
   '{"heading":"ผลงานและบริการ","body":"ออกแบบโลโก้เริ่มต้น 1,500 บาท แก้ได้ 3 ครั้ง"}'),
  ('e0000000-0000-4000-8000-0000000000b1', 'b0000000-0000-4000-8000-00000000000b', 'link', 1,
   '{"label":"ดูพอร์ตโฟลิโอ","url":"https://example.com/portfolio"}'),
  ('e0000000-0000-4000-8000-0000000000b1', 'b0000000-0000-4000-8000-00000000000b', 'booking', 2,
   '{"label":"ขอจองงาน / ขอใบเสนอราคา","description":"ตอบกลับภายใน 24 ชั่วโมง","url":"https://line.me/ti/p/example"}');
