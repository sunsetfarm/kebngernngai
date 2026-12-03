-- =============================================================
-- เฟส 7 (โมดูลร้านในไบโอ): ร้าน + บล็อกเนื้อหา
-- migration แบบเพิ่มอย่างเดียว ไม่แก้ตารางเดิม
-- =============================================================

-- ---------- คำสงวนสำหรับ username (ต้องตรงกับ src/lib/store/username.ts มี test ตรวจ) ----------
create or replace function public.is_reserved_username(p_username text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select lower(p_username) = any (array[
    'admin', 'administrator', 'root', 'system', 'support', 'help', 'helpdesk', 'contact', 'about',
    'api', 'app', 'www', 'mail', 'email', 'ftp', 'cdn', 'static', 'assets', 'img', 'images', 'media',
    'login', 'logout', 'signin', 'signup', 'register', 'auth', 'oauth', 'account', 'accounts',
    'settings', 'dashboard', 'billing', 'pricing', 'plans', 'pro', 'upgrade', 'checkout', 'pay', 'payment',
    'payments', 'invoice', 'invoices', 'receipt', 'receipts', 'quotation', 'quotations', 'documents',
    'customers', 'reports', 'store', 'stores', 'shop', 'shops', 'order', 'orders', 'product', 'products',
    'privacy', 'terms', 'refund', 'legal', 'security', 'status', 'blog', 'news', 'docs', 'official',
    'kebngernngai', 'kebngern', 'promptpay', 'stripe', 'supabase', 'vercel', 'test', 'null', 'undefined',
    'onboarding', 'sitemap', 'robots', 'favicon', 'report', 'abuse', 'staff', 'team', 'moderator', 'owner'
  ]);
$$;

-- ---------- stores: 1 ร้านต่อ 1 ธุรกิจ ----------
create table public.stores (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null unique references public.businesses (id) on delete cascade,
  -- อังกฤษตัวเล็ก ตัวเลข ขีดกลาง 3-30 ตัว ห้ามขึ้นต้น/ลงท้าย/ติดกันด้วยขีด
  username text not null unique check (
    username ~ '^[a-z0-9]([a-z0-9-]{1,28})[a-z0-9]$'
    and username !~ '--'
    and not public.is_reserved_username(username)
  ),
  -- จำนวนครั้งที่เปลี่ยน username แล้ว (จำกัดใน trigger)
  username_changes integer not null default 0 check (username_changes >= 0),
  display_name text not null check (char_length(display_name) between 1 and 80),
  bio text check (char_length(bio) <= 300),
  avatar_path text,
  cover_path text,
  -- [{ "platform": "facebook", "url": "https://..." }] สูงสุด 8 รายการ
  social_links jsonb not null default '[]'::jsonb
    check (jsonb_typeof(social_links) = 'array' and jsonb_array_length(social_links) <= 8),
  theme text not null default 'classic'
    check (theme in ('classic', 'minimal', 'pastel', 'bold', 'nature', 'midnight')),
  primary_color text check (primary_color ~ '^#[0-9a-fA-F]{6}$'),
  color_scheme text not null default 'auto' check (color_scheme in ('auto', 'light', 'dark')),
  is_published boolean not null default false,
  brand_badge_hidden boolean not null default false,
  -- ผู้ดูแลระบบระงับร้าน (เช่น จากรายงานเนื้อหา) แก้ได้เฉพาะ service role
  suspended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger stores_updated_at before update on public.stores
  for each row execute function public.set_updated_at();

-- ---------- store_blocks ----------
create table public.store_blocks (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  type text not null check (type in ('product', 'link', 'text', 'youtube', 'booking', 'tip')),
  position integer not null default 0,
  config jsonb not null default '{}'::jsonb check (jsonb_typeof(config) = 'object' and pg_column_size(config) <= 4096),
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index store_blocks_store_position_idx on public.store_blocks (store_id, position);

create trigger store_blocks_updated_at before update on public.store_blocks
  for each row execute function public.set_updated_at();

-- ---------- กฎของร้าน (ฝั่งฐานข้อมูล กันการเรียก API ตรง) ----------
-- ค่าต้องตรงกับ src/config/plans.ts และ src/config/store-themes.ts (มี test ตรวจ)
create or replace function public.store_rule(p_key text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_key
    when 'username_changes' then 3
    when 'max_blocks' then 50
  end;
$$;

create or replace function public.is_pro_store_theme(p_theme text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_theme in ('pastel', 'bold', 'nature', 'midnight');
$$;

create or replace function public.enforce_store_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- service role หรือการเชื่อมต่อฐานข้อมูลตรงของผู้ดูแล (ไม่มี JWT) แก้ช่องของระบบได้
  -- คำขอผ่าน API มี role ใน JWT เสมอ (anon/authenticated) จึงไม่เข้าเงื่อนไขนี้
  v_is_service boolean := coalesce(auth.role(), 'service_role') = 'service_role';
begin
  if tg_op = 'UPDATE' then
    -- ผู้ใช้แก้ business_id / suspended_at / ตัวนับเองไม่ได้
    if not v_is_service then
      new.business_id := old.business_id;
      new.suspended_at := old.suspended_at;
      new.username_changes := old.username_changes;
    end if;
    if new.username is distinct from old.username then
      if old.username_changes >= public.store_rule('username_changes') then
        raise exception 'เปลี่ยนชื่อร้านได้ไม่เกิน % ครั้ง', public.store_rule('username_changes')
          using errcode = 'KGS01';
      end if;
      new.username_changes := old.username_changes + 1;
    end if;
  else
    if not v_is_service then
      new.username_changes := 0;
      new.suspended_at := null;
    end if;
  end if;

  -- ธีม Pro และการซ่อนป้ายแบรนด์ ตรวจเฉพาะตอนที่ค่าเปลี่ยน
  -- (แพ็กเกจหมดอายุแล้วค่าเดิมยังเก็บไว้ หน้าร้านจะใช้ค่าพื้นฐานแทนตอนแสดงผล)
  if public.is_pro_store_theme(new.theme)
     and (tg_op = 'INSERT' or new.theme is distinct from old.theme)
     and not public.business_is_pro(new.business_id) then
    raise exception 'ธีมนี้ใช้ได้กับแพ็กเกจ Pro' using errcode = 'KGS02';
  end if;
  if new.brand_badge_hidden
     and (tg_op = 'INSERT' or not old.brand_badge_hidden)
     and not public.business_is_pro(new.business_id) then
    raise exception 'การซ่อนป้ายแบรนด์ใช้ได้กับแพ็กเกจ Pro' using errcode = 'KGS02';
  end if;
  return new;
end;
$$;

create trigger stores_enforce_rules before insert or update on public.stores
  for each row execute function public.enforce_store_rules();

create or replace function public.enforce_store_block_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- บล็อกต้องอยู่ในร้านของธุรกิจเดียวกัน
  if not exists (select 1 from public.stores s where s.id = new.store_id and s.business_id = new.business_id) then
    raise exception 'ไม่พบร้าน' using errcode = 'KGS03';
  end if;
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext('store_blocks:' || new.store_id::text));
    if (select count(*) from public.store_blocks b where b.store_id = new.store_id) >= public.store_rule('max_blocks') then
      raise exception 'เพิ่มบล็อกได้ไม่เกิน % บล็อก', public.store_rule('max_blocks') using errcode = 'KGS04';
    end if;
  elsif new.store_id is distinct from old.store_id or new.type is distinct from old.type then
    raise exception 'เปลี่ยนร้านหรือชนิดของบล็อกไม่ได้' using errcode = 'KGS03';
  end if;
  return new;
end;
$$;

create trigger store_blocks_enforce_rules before insert or update on public.store_blocks
  for each row execute function public.enforce_store_block_rules();

revoke all on function public.enforce_store_rules() from public, anon, authenticated;
revoke all on function public.enforce_store_block_rules() from public, anon, authenticated;

-- ---------- RLS ----------
alter table public.stores enable row level security;
alter table public.store_blocks enable row level security;
revoke all on public.stores, public.store_blocks from anon;

create policy "stores: เจ้าของจัดการร้านตัวเอง" on public.stores
  for all to authenticated
  using (business_id = (select public.current_business_id()))
  with check (business_id = (select public.current_business_id()));

create policy "store_blocks: เจ้าของจัดการบล็อกตัวเอง" on public.store_blocks
  for all to authenticated
  using (business_id = (select public.current_business_id()))
  with check (business_id = (select public.current_business_id()));

-- ---------- หน้าร้านสาธารณะ: อ่านผ่าน function เท่านั้น ----------
-- คืนเฉพาะร้านที่เผยแพร่และไม่ถูกระงับ, เฉพาะบล็อกที่เปิดแสดง, ไม่คืน business_id หรือข้อมูลภายใน
create or replace function public.get_public_store(p_username text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'username', s.username,
    'display_name', s.display_name,
    'bio', s.bio,
    'avatar_path', s.avatar_path,
    'cover_path', s.cover_path,
    'social_links', s.social_links,
    'theme', s.theme,
    'primary_color', s.primary_color,
    'color_scheme', s.color_scheme,
    'brand_badge_hidden', s.brand_badge_hidden,
    'is_pro', public.business_is_pro(s.business_id),
    'updated_at', s.updated_at,
    'blocks', coalesce((
      select jsonb_agg(jsonb_build_object('id', b.id, 'type', b.type, 'config', b.config) order by b.position, b.created_at)
      from public.store_blocks b
      where b.store_id = s.id and b.is_visible
        -- สินค้าและเลี้ยงกาแฟยังไม่เปิด (เฟส 8-9)
        and b.type in ('link', 'text', 'youtube', 'booking')
    ), '[]'::jsonb)
  )
  from public.stores s
  where s.username = lower(p_username) and s.is_published and s.suspended_at is null;
$$;

revoke all on function public.get_public_store(text) from public;
grant execute on function public.get_public_store(text) to anon, authenticated, service_role;

-- รายชื่อร้านที่เผยแพร่สำหรับ sitemap
create or replace function public.list_public_store_usernames()
returns table (username text, updated_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select s.username, s.updated_at from public.stores s
  where s.is_published and s.suspended_at is null
  order by s.updated_at desc
  limit 5000;
$$;

revoke all on function public.list_public_store_usernames() from public;
grant execute on function public.list_public_store_usernames() to anon, authenticated, service_role;

-- ---------- Storage: รูปโปรไฟล์และปกร้าน (สาธารณะเพราะแสดงบนหน้าร้าน) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('store-media', 'store-media', true, 2 * 1024 * 1024, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "store-media: เจ้าของจัดการได้" on storage.objects
  for all to authenticated
  using (
    bucket_id = 'store-media'
    and (storage.foldername(name))[1] = (select public.current_business_id())::text
  )
  with check (
    bucket_id = 'store-media'
    and (storage.foldername(name))[1] = (select public.current_business_id())::text
  );
