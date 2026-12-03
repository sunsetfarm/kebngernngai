-- =============================================================
-- เฟส 2: เลขที่เอกสารอัตโนมัติ และบันทึกเอกสาร+รายการแบบ atomic
-- =============================================================

-- ยอดที่ลูกค้าต้องโอนจริง = ยอดรวม - หัก ณ ที่จ่าย
alter table public.documents
  add column amount_due_satang bigint generated always as (total_satang - withholding_satang) stored;

alter table public.documents
  add constraint withholding_not_more_than_total check (withholding_satang <= total_satang),
  add constraint discount_not_more_than_subtotal check (discount_satang <= subtotal_satang),
  add constraint vat_only_with_mode check (vat_mode <> 'none' or vat_satang = 0);

-- ---------- เลขที่เอกสาร: {prefix}-{ปี พ.ศ.}-{0001} รันแยกตามธุรกิจ/ประเภท/ปี ----------
create or replace function public.next_document_number(p_type text, p_issue_date date)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_business uuid := public.current_business_id();
  v_prefix text;
  v_year integer;
  v_next integer;
begin
  if v_business is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_type not in ('quotation', 'invoice', 'receipt') then
    raise exception 'invalid document type';
  end if;

  select case p_type
           when 'quotation' then number_prefix_quotation
           when 'invoice' then number_prefix_invoice
           else number_prefix_receipt
         end
    into v_prefix
    from public.businesses where id = v_business;

  v_year := extract(year from coalesce(p_issue_date, (now() at time zone 'Asia/Bangkok')::date))::integer + 543;

  insert into public.document_counters as c (business_id, type, year, last_value)
  values (v_business, p_type, v_year, 1)
  on conflict (business_id, type, year) do update set last_value = c.last_value + 1
  returning last_value into v_next;

  return v_prefix || '-' || v_year || '-' || lpad(v_next::text, 4, '0');
end;
$$;

revoke all on function public.next_document_number(text, date) from public, anon;
grant execute on function public.next_document_number(text, date) to authenticated;

-- ---------- บันทึกเอกสาร (สร้างใหม่หรือแก้ไข) พร้อมรายการ ใน transaction เดียว ----------
-- security invoker: RLS ของผู้เรียกทำงานเต็มที่ ตัวเลขยอดคำนวณจาก server (lib/documents/totals.ts)
create or replace function public.save_document(p_id uuid, p_doc jsonb, p_items jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_business uuid := public.current_business_id();
  v_id uuid := p_id;
  v_status text;
  v_type text := p_doc ->> 'type';
  v_issue date := coalesce((p_doc ->> 'issue_date')::date, (now() at time zone 'Asia/Bangkok')::date);
  v_item jsonb;
  v_pos integer := 0;
begin
  if v_business is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'document must have at least one item';
  end if;

  if v_id is null then
    insert into public.documents (
      business_id, customer_id, type, number, issue_date, due_date,
      subtotal_satang, discount_satang, shipping_satang, vat_mode, vat_satang,
      withholding_rate_bp, withholding_satang, total_satang, notes, source_document_id, created_by
    ) values (
      v_business,
      nullif(p_doc ->> 'customer_id', '')::uuid,
      v_type,
      public.next_document_number(v_type, v_issue),
      v_issue,
      nullif(p_doc ->> 'due_date', '')::date,
      (p_doc ->> 'subtotal_satang')::bigint,
      (p_doc ->> 'discount_satang')::bigint,
      (p_doc ->> 'shipping_satang')::bigint,
      p_doc ->> 'vat_mode',
      (p_doc ->> 'vat_satang')::bigint,
      (p_doc ->> 'withholding_rate_bp')::integer,
      (p_doc ->> 'withholding_satang')::bigint,
      (p_doc ->> 'total_satang')::bigint,
      nullif(p_doc ->> 'notes', ''),
      nullif(p_doc ->> 'source_document_id', '')::uuid,
      auth.uid()
    )
    returning id into v_id;

    insert into public.audit_log (business_id, actor_id, actor_type, entity_type, entity_id, action, details)
    values (v_business, auth.uid(), 'owner', 'document', v_id, 'created',
            jsonb_build_object('type', v_type, 'source_document_id', p_doc ->> 'source_document_id'));
  else
    select status into v_status from public.documents where id = v_id for update;
    if not found then
      raise exception 'document not found' using errcode = 'P0002';
    end if;
    if v_status not in ('draft', 'sent', 'viewed') then
      raise exception 'document is locked' using errcode = '55000';
    end if;

    -- ประเภทและเลขที่เอกสารเปลี่ยนไม่ได้หลังสร้าง
    update public.documents set
      customer_id = nullif(p_doc ->> 'customer_id', '')::uuid,
      issue_date = v_issue,
      due_date = nullif(p_doc ->> 'due_date', '')::date,
      subtotal_satang = (p_doc ->> 'subtotal_satang')::bigint,
      discount_satang = (p_doc ->> 'discount_satang')::bigint,
      shipping_satang = (p_doc ->> 'shipping_satang')::bigint,
      vat_mode = p_doc ->> 'vat_mode',
      vat_satang = (p_doc ->> 'vat_satang')::bigint,
      withholding_rate_bp = (p_doc ->> 'withholding_rate_bp')::integer,
      withholding_satang = (p_doc ->> 'withholding_satang')::bigint,
      total_satang = (p_doc ->> 'total_satang')::bigint,
      notes = nullif(p_doc ->> 'notes', '')
    where id = v_id;

    delete from public.document_items where document_id = v_id;

    insert into public.audit_log (business_id, actor_id, actor_type, entity_type, entity_id, action)
    values (v_business, auth.uid(), 'owner', 'document', v_id, 'updated');
  end if;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    insert into public.document_items (document_id, business_id, position, name, quantity, unit, unit_price_satang, amount_satang)
    values (
      v_id, v_business, v_pos,
      v_item ->> 'name',
      (v_item ->> 'quantity')::numeric,
      nullif(v_item ->> 'unit', ''),
      (v_item ->> 'unit_price_satang')::bigint,
      (v_item ->> 'amount_satang')::bigint
    );
    v_pos := v_pos + 1;
  end loop;

  return v_id;
end;
$$;

revoke all on function public.save_document(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.save_document(uuid, jsonb, jsonb) to authenticated;

-- ค้นหาลูกค้าตามชื่อเร็วขึ้น
create index if not exists customers_business_created_idx on public.customers (business_id, created_at desc);
create index if not exists documents_business_created_idx on public.documents (business_id, created_at desc);
