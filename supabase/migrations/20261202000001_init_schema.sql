-- =============================================================
-- เก็บเงินง่าย: schema เริ่มต้น (เฟส 1)
-- เงินทั้งหมดเก็บเป็น "สตางค์" (bigint) ห้ามใช้ float/numeric กับเงิน
-- เวลาทั้งหมดเก็บเป็น timestamptz (UTC) / date (ค.ศ.) แปลงเป็น พ.ศ. ตอนแสดงผล
-- =============================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- helper: updated_at ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- profiles (1:1 กับ auth.users) ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 120),
  -- ความยินยอมตาม PDPA ตอนสมัคร
  terms_accepted_at timestamptz,
  privacy_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------- businesses (เฟสแรก: 1 ผู้ใช้ = 1 ธุรกิจ) ----------
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  kind text not null check (kind in ('seller', 'freelancer')),
  promptpay_id text check (promptpay_id ~ '^(0[0-9]{9}|[0-9]{13})$'),
  promptpay_type text check (promptpay_type in ('phone', 'national_id')),
  address text check (char_length(address) <= 500),
  tax_id text check (tax_id ~ '^[0-9]{13}$'),
  phone text check (char_length(phone) <= 20),
  logo_path text,
  vat_registered boolean not null default false,
  brand_color text check (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  -- รูปแบบเลขที่เอกสาร: {prefix}-{yyyy พ.ศ.}-{running 4 หลัก}
  number_prefix_quotation text not null default 'QT' check (number_prefix_quotation ~ '^[A-Za-z0-9]{1,8}$'),
  number_prefix_invoice text not null default 'INV' check (number_prefix_invoice ~ '^[A-Za-z0-9]{1,8}$'),
  number_prefix_receipt text not null default 'RC' check (number_prefix_receipt ~ '^[A-Za-z0-9]{1,8}$'),
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint promptpay_pair check ((promptpay_id is null) = (promptpay_type is null))
);

create trigger businesses_updated_at before update on public.businesses
  for each row execute function public.set_updated_at();

-- ---------- customers ----------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  phone text check (char_length(phone) <= 20),
  line_id text check (char_length(line_id) <= 100),
  email text check (char_length(email) <= 200),
  address text check (char_length(address) <= 500),
  tax_id text check (tax_id ~ '^[0-9]{13}$'),
  note text check (char_length(note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index customers_business_idx on public.customers (business_id, name);
-- ใช้ใน composite FK เพื่อกันการอ้างลูกค้าข้ามธุรกิจ
alter table public.customers add constraint customers_id_business_uq unique (id, business_id);

create trigger customers_updated_at before update on public.customers
  for each row execute function public.set_updated_at();

-- ---------- documents ----------
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  customer_id uuid,
  type text not null check (type in ('quotation', 'invoice', 'receipt')),
  -- "เกินกำหนด" ไม่เก็บเป็นสถานะ คำนวณจาก due_date ตอนอ่าน
  status text not null default 'draft'
    check (status in ('draft', 'sent', 'viewed', 'partially_paid', 'paid', 'cancelled')),
  number text not null check (char_length(number) <= 40),
  issue_date date not null default (now() at time zone 'Asia/Bangkok')::date,
  due_date date,
  subtotal_satang bigint not null default 0 check (subtotal_satang >= 0),
  discount_satang bigint not null default 0 check (discount_satang >= 0),
  shipping_satang bigint not null default 0 check (shipping_satang >= 0),
  vat_mode text not null default 'none' check (vat_mode in ('none', 'inclusive', 'exclusive')),
  vat_satang bigint not null default 0 check (vat_satang >= 0),
  -- อัตราหัก ณ ที่จ่ายเป็น basis point (100 = 1%, 300 = 3%)
  withholding_rate_bp integer not null default 0 check (withholding_rate_bp in (0, 100, 300)),
  withholding_satang bigint not null default 0 check (withholding_satang >= 0),
  total_satang bigint not null default 0 check (total_satang >= 0),
  notes text check (char_length(notes) <= 2000),
  public_token text not null unique
    default encode(extensions.gen_random_bytes(24), 'hex'),
  public_enabled boolean not null default false,
  source_document_id uuid references public.documents (id) on delete set null,
  sent_at timestamptz,
  viewed_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint documents_number_unique unique (business_id, number),
  constraint documents_id_business_uq unique (id, business_id),
  constraint documents_customer_same_business
    foreign key (customer_id, business_id) references public.customers (id, business_id)
    on delete restrict,
  constraint due_after_issue check (due_date is null or due_date >= issue_date)
);

create index documents_business_status_idx on public.documents (business_id, status, due_date);
create index documents_customer_idx on public.documents (customer_id);

create trigger documents_updated_at before update on public.documents
  for each row execute function public.set_updated_at();

-- ตัวนับเลขที่เอกสาร (แยกตามธุรกิจ/ประเภท/ปี) ใช้ในเฟส 2
create table public.document_counters (
  business_id uuid not null references public.businesses (id) on delete cascade,
  type text not null check (type in ('quotation', 'invoice', 'receipt')),
  year integer not null,
  last_value integer not null default 0,
  primary key (business_id, type, year)
);

-- ---------- document_items ----------
create table public.document_items (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null,
  business_id uuid not null,
  position integer not null default 0,
  name text not null check (char_length(name) between 1 and 300),
  -- จำนวนรองรับทศนิยม 3 ตำแหน่ง เช่น 1.5 กก. (ไม่ใช่เงิน)
  quantity numeric(12, 3) not null default 1 check (quantity > 0),
  unit text check (char_length(unit) <= 30),
  unit_price_satang bigint not null check (unit_price_satang >= 0),
  amount_satang bigint not null check (amount_satang >= 0),
  created_at timestamptz not null default now(),
  constraint document_items_document_same_business
    foreign key (document_id, business_id) references public.documents (id, business_id)
    on delete cascade
);

create index document_items_document_idx on public.document_items (document_id, position);

-- ---------- payments ----------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null,
  business_id uuid not null,
  amount_satang bigint not null check (amount_satang > 0),
  method text not null check (method in ('transfer', 'promptpay', 'cash', 'other')),
  source text not null default 'owner' check (source in ('owner', 'public_slip')),
  slip_path text,
  paid_at timestamptz not null default now(),
  confirmed_at timestamptz,
  confirmed_by uuid references auth.users (id) on delete set null,
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  constraint payments_document_same_business
    foreign key (document_id, business_id) references public.documents (id, business_id)
    on delete cascade
);

create index payments_document_idx on public.payments (document_id);
create index payments_business_paid_idx on public.payments (business_id, paid_at);

-- ---------- item_templates ----------
create table public.item_templates (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 300),
  unit text check (char_length(unit) <= 30),
  unit_price_satang bigint not null default 0 check (unit_price_satang >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index item_templates_business_idx on public.item_templates (business_id, name);

create trigger item_templates_updated_at before update on public.item_templates
  for each row execute function public.set_updated_at();

-- ---------- subscriptions (เขียนได้เฉพาะ server/webhook ด้วย service role) ----------
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null unique references public.businesses (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  status text not null default 'active',
  billing_interval text check (billing_interval in ('month', 'year')),
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  current_period_end timestamptz,
  plan_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger subscriptions_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();

-- ---------- stripe_events (idempotency ของ webhook) ----------
create table public.stripe_events (
  event_id text primary key,
  type text not null,
  processed_at timestamptz not null default now()
);

-- ---------- audit_log (append-only) ----------
create table public.audit_log (
  id bigint generated always as identity primary key,
  business_id uuid not null references public.businesses (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  -- 'owner' | 'customer' (ผ่านลิงก์สาธารณะ) | 'system'
  actor_type text not null default 'owner' check (actor_type in ('owner', 'customer', 'system')),
  entity_type text not null,
  entity_id uuid,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index audit_log_entity_idx on public.audit_log (business_id, entity_type, entity_id, created_at desc);

-- ---------- ผู้ใช้ใหม่ -> สร้าง profile อัตโนมัติ ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- ธุรกิจใหม่ -> สร้าง subscription แพ็กเกจฟรี ----------
create or replace function public.handle_new_business()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.subscriptions (business_id, plan, status)
  values (new.id, 'free', 'active')
  on conflict (business_id) do nothing;
  return new;
end;
$$;

create trigger on_business_created
  after insert on public.businesses
  for each row execute function public.handle_new_business();
