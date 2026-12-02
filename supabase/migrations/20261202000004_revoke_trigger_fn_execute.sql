-- ฟังก์ชัน trigger ไม่ควรถูกเรียกผ่าน /rest/v1/rpc (แก้ตาม Supabase security advisor)
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_new_business() from public, anon, authenticated;
