-- =============================================================
-- เฟส 3: รับเงิน สถานะเอกสารอัตโนมัติ audit trail และ rate limit
-- =============================================================

-- สลิปที่ร้านปฏิเสธ (สลิปที่ยังไม่ยืนยันและยังไม่ปฏิเสธ = รอตรวจ)
alter table public.payments
  add column rejected_at timestamptz,
  add column payer_note text check (char_length(payer_note) <= 500),
  add constraint payments_not_both check (confirmed_at is null or rejected_at is null);

create index payments_pending_idx on public.payments (business_id) where confirmed_at is null and rejected_at is null;

-- ---------- คำนวณสถานะเอกสารจากยอดที่ยืนยันรับแล้ว ----------
create or replace function public.recompute_document_status(p_doc uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_due bigint;
  v_status text;
  v_viewed timestamptz;
  v_paid bigint;
  v_new text;
begin
  select amount_due_satang, status, viewed_at into v_due, v_status, v_viewed
    from public.documents where id = p_doc for update;
  if not found or v_status = 'cancelled' then
    return;
  end if;

  select coalesce(sum(amount_satang), 0) into v_paid
    from public.payments where document_id = p_doc and confirmed_at is not null;

  if v_paid > 0 and v_paid >= v_due then
    v_new := 'paid';
  elsif v_paid > 0 then
    v_new := 'partially_paid';
  elsif v_status in ('paid', 'partially_paid') then
    v_new := case when v_viewed is not null then 'viewed' else 'sent' end;
  else
    return;
  end if;

  if v_new <> v_status then
    update public.documents set status = v_new where id = p_doc;
  end if;
end;
$$;

revoke all on function public.recompute_document_status(uuid) from public, anon, authenticated;

create or replace function public.payments_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.recompute_document_status(coalesce(new.document_id, old.document_id));
  return null;
end;
$$;

revoke all on function public.payments_changed() from public, anon, authenticated;

create trigger payments_recompute_status
  after insert or update or delete on public.payments
  for each row execute function public.payments_changed();

-- ---------- บันทึกทุกการเปลี่ยนสถานะเอกสารลง audit_log ----------
create or replace function public.log_document_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    insert into public.audit_log (business_id, actor_id, actor_type, entity_type, entity_id, action, details)
    values (
      new.business_id,
      auth.uid(),
      -- ไม่มีผู้ใช้ที่ login = การกระทำจากหน้าลิงก์สาธารณะ (ลูกค้า) ผ่าน server
      case when auth.uid() is null then 'customer' else 'owner' end,
      'document',
      new.id,
      'status_changed',
      jsonb_build_object('from', old.status, 'to', new.status)
    );
  end if;
  return new;
end;
$$;

revoke all on function public.log_document_status_change() from public, anon, authenticated;

create trigger documents_log_status
  after update of status on public.documents
  for each row execute function public.log_document_status_change();

-- ---------- rate limit แบบง่ายในฐานข้อมูล (ไม่ต้องใช้บริการเสียเงิน) ----------
create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (key, window_start)
);
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;

-- คืน true ถ้ายังไม่เกินโควตา (เรียกจาก server ด้วย service role เท่านั้น)
create or replace function public.hit_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  insert into public.rate_limits as r (key, window_start, hits)
  values (p_key, v_window, 1)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning hits into v_hits;

  -- เก็บกวาดหน้าต่างเก่า (ไม่ต้องทำทุกครั้ง)
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;

  return v_hits <= p_limit;
end;
$$;

revoke all on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;
