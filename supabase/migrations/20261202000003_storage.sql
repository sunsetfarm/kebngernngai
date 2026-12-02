-- =============================================================
-- Storage: bucket แบบ private ทั้งหมด เข้าถึงผ่าน signed URL ที่หมดอายุ
-- โครง path: {business_id}/{ชื่อไฟล์}
-- =============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('logos', 'logos', false, 2 * 1024 * 1024, array['image/png', 'image/jpeg', 'image/webp']),
  -- สลิปจากลูกค้า (เฟส 3): อัปโหลดผ่าน server ที่ตรวจ token + rate limit แล้วเท่านั้น
  ('slips', 'slips', false, 5 * 1024 * 1024, array['image/png', 'image/jpeg', 'application/pdf'])
on conflict (id) do nothing;

create policy "logos: เจ้าของจัดการได้" on storage.objects
  for all to authenticated
  using (
    bucket_id = 'logos'
    and (storage.foldername(name))[1] = (select public.current_business_id())::text
  )
  with check (
    bucket_id = 'logos'
    and (storage.foldername(name))[1] = (select public.current_business_id())::text
  );

create policy "slips: เจ้าของอ่านได้" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'slips'
    and (storage.foldername(name))[1] = (select public.current_business_id())::text
  );
