-- =============================================================
-- เฟส 5: แพ็กเกจ Free/Pro, ขีดจำกัดฝั่งฐานข้อมูล, ข้อมูล Stripe
-- =============================================================

alter table public.subscriptions
  add column payment_method text check (payment_method in ('card', 'promptpay')),
  add column cancel_at_period_end boolean not null default false,
  add column last_payment_failed_at timestamptz;

alter table public.stripe_events
  add column business_id uuid references public.businesses (id) on delete set null;

-- ---------- แพ็กเกจที่ใช้ได้จริงตอนนี้ ----------
-- Pro = plan 'pro' และยังไม่หมดอายุ (plan_expires_at อัปเดตจาก webhook เท่านั้น)
create or replace function public.business_is_pro(p_business uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.business_id = p_business and s.plan = 'pro' and s.plan_expires_at > now()
  );
$$;

revoke all on function public.business_is_pro(uuid) from public, anon;
grant execute on function public.business_is_pro(uuid) to authenticated, service_role;

-- ขีดจำกัดแพ็กเกจฟรี: ค่าต้องตรงกับ src/config/plans.ts (มี unit test ตรวจว่าตรงกัน)
create or replace function public.free_plan_limit(p_key text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_key
    when 'documents_per_month' then 10
    when 'customers' then 20
  end;
$$;

-- ---------- บังคับขีดจำกัดในฐานข้อมูล (กันการเรียก API ตรงข้ามหน้าเว็บ) ----------
create or replace function public.enforce_document_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_month_start timestamptz := date_trunc('month', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok';
begin
  if public.business_is_pro(new.business_id) then
    return new;
  end if;
  -- กันกดสร้างพร้อมกันหลายใบจนเกินโควตา
  perform pg_advisory_xact_lock(hashtext('document_quota:' || new.business_id::text));
  select count(*) into v_count from public.documents
    where business_id = new.business_id and created_at >= v_month_start;
  if v_count >= public.free_plan_limit('documents_per_month') then
    raise exception 'quota exceeded: documents' using errcode = 'KGQ01';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_document_quota() from public, anon, authenticated;

create trigger documents_enforce_quota
  before insert on public.documents
  for each row execute function public.enforce_document_quota();

create or replace function public.enforce_customer_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if public.business_is_pro(new.business_id) then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtext('customer_quota:' || new.business_id::text));
  select count(*) into v_count from public.customers where business_id = new.business_id;
  if v_count >= public.free_plan_limit('customers') then
    raise exception 'quota exceeded: customers' using errcode = 'KGQ02';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_customer_quota() from public, anon, authenticated;

create trigger customers_enforce_quota
  before insert on public.customers
  for each row execute function public.enforce_customer_quota();
