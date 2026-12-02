-- =============================================================
-- เฟส 6: บันทึกอีเมลแจ้งเตือนที่ส่งแล้ว (กันส่งซ้ำ)
-- =============================================================
create table public.notification_log (
  id bigint generated always as identity primary key,
  business_id uuid not null references public.businesses (id) on delete cascade,
  kind text not null,
  ref text not null,
  sent_at timestamptz not null default now(),
  unique (business_id, kind, ref)
);

alter table public.notification_log enable row level security;
-- ไม่มี policy: ใช้ได้เฉพาะ server (service role)
revoke all on public.notification_log from anon, authenticated;
