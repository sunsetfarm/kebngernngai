-- =============================================================
-- Row Level Security: ผู้ใช้เห็น/แก้ได้เฉพาะข้อมูลธุรกิจของตัวเอง
-- anon (ไม่ได้ login) เข้าตารางตรงๆ ไม่ได้เลย
-- หน้าเอกสารสาธารณะ (เฟส 3) จะเข้าผ่าน security definer function ด้วย public_token
-- =============================================================

-- ธุรกิจของผู้ใช้ที่ login อยู่ (security definer เพื่อไม่ให้ policy วนเรียกกันเอง)
create or replace function public.current_business_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.businesses where owner_id = auth.uid()
$$;

revoke all on function public.current_business_id() from public, anon;
grant execute on function public.current_business_id() to authenticated;

-- เปิด RLS ทุกตาราง
alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.customers enable row level security;
alter table public.documents enable row level security;
alter table public.document_counters enable row level security;
alter table public.document_items enable row level security;
alter table public.payments enable row level security;
alter table public.item_templates enable row level security;
alter table public.subscriptions enable row level security;
alter table public.stripe_events enable row level security;
alter table public.audit_log enable row level security;

-- anon ไม่มีสิทธิ์ใดๆ กับตารางโดยตรง
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

-- ---------- profiles ----------
create policy "profiles: อ่านของตัวเอง" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: แก้ของตัวเอง" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ---------- businesses ----------
create policy "businesses: อ่านของตัวเอง" on public.businesses
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "businesses: สร้างของตัวเอง" on public.businesses
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "businesses: แก้ของตัวเอง" on public.businesses
  for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "businesses: ลบของตัวเอง" on public.businesses
  for delete to authenticated using (owner_id = (select auth.uid()));

-- ---------- ตารางที่ผูกกับ business_id: อ่าน/เขียนได้เฉพาะธุรกิจตัวเอง ----------
do $$
declare
  t text;
begin
  foreach t in array array['customers', 'documents', 'document_items', 'payments', 'item_templates']
  loop
    execute format(
      'create policy "%1$s: เฉพาะธุรกิจตัวเอง" on public.%1$I for all to authenticated
         using (business_id = (select public.current_business_id()))
         with check (business_id = (select public.current_business_id()))',
      t
    );
  end loop;
end
$$;

-- ---------- ตารางที่อ่านได้อย่างเดียว (เขียนผ่าน server/function เท่านั้น) ----------
create policy "document_counters: อ่านของตัวเอง" on public.document_counters
  for select to authenticated using (business_id = (select public.current_business_id()));
revoke insert, update, delete on public.document_counters from authenticated;

create policy "subscriptions: อ่านของตัวเอง" on public.subscriptions
  for select to authenticated using (business_id = (select public.current_business_id()));
-- plan/สถานะแพ็กเกจเปลี่ยนได้เฉพาะ webhook (service role) เท่านั้น
revoke insert, update, delete on public.subscriptions from authenticated;

-- stripe_events: ไม่มี policy = authenticated เข้าไม่ได้ (เฉพาะ service role)
revoke all on public.stripe_events from authenticated;

-- ---------- audit_log: append-only ----------
create policy "audit_log: อ่านของตัวเอง" on public.audit_log
  for select to authenticated using (business_id = (select public.current_business_id()));
create policy "audit_log: บันทึกในนามตัวเอง" on public.audit_log
  for insert to authenticated
  with check (
    business_id = (select public.current_business_id())
    and actor_id = (select auth.uid())
    and actor_type = 'owner'
  );
revoke update, delete on public.audit_log from authenticated;
