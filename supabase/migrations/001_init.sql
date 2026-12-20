-- ============================================================================
-- BILLER — Complete Supabase Schema, RLS Policies, Storage & Inventory RPCs
-- Paste this entire file into Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. COMPANIES (One business profile per user)
create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  has_gstin boolean not null default true,
  gstin text default '',
  company_name text not null,
  full_name text not null,
  email text default '',
  phone text default '',
  address_line1 text not null,
  address_line2 text default '',
  pincode text not null,
  city text not null,
  state text not null,
  state_code text default '',
  logo_url text default '',
  bank_name text default '',
  bank_account_no text default '',
  bank_ifsc text default '',
  invoice_prefix text not null default 'INV-',
  next_invoice_no integer not null default 1,
  terms_title text not null default 'Terms and Conditions',
  terms_detail text not null default E'1. Subject to our home Jurisdiction.\n2. Our Responsibility Ceases as soon as goods leaves our Premises.\n3. Goods once sold will not be taken back.',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. PARTIES (Customers & Vendors)
create table if not exists public.parties (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  company_type text not null check (company_type in ('customer', 'vendor', 'both')) default 'customer',
  gstin text default '',
  company_name text not null,
  contact_person text default '',
  phone text default '',
  email text default '',
  registration_type text not null default 'Unregistered',
  pan text default '',
  billing_address1 text default '',
  billing_address2 text default '',
  landmark text default '',
  city text not null,
  country text not null default 'India',
  state text not null,
  state_code text default '',
  pincode text default '',
  eway_distance_km numeric(10,2) default 0,
  has_shipping boolean not null default false,
  shipping_address1 text default '',
  shipping_address2 text default '',
  shipping_city text default '',
  shipping_state text default '',
  shipping_pincode text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. PRODUCTS / SERVICES / INVENTORY
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_type text not null check (item_type in ('product', 'service', 'additional_charge')) default 'product',
  name text not null,
  note text default '',
  barcode text default '',
  hsn_sac text default '',
  uom text not null default 'PCS',
  tax_rate numeric(5,2) not null default 18,
  cess_percent numeric(5,2) not null default 0,
  cess_amount numeric(12,2) not null default 0,
  cess_type text not null default 'Fixed',
  sell_price numeric(12,2) not null default 0,
  sell_price_incl_tax numeric(12,2) not null default 0,
  sale_discount numeric(12,2) not null default 0,
  sale_discount_type text not null default 'Rupee',
  purchase_price numeric(12,2) not null default 0,
  purchase_price_incl_tax numeric(12,2) not null default 0,
  purchase_discount numeric(12,2) not null default 0,
  purchase_discount_type text not null default 'Rupee',
  stock_qty numeric(12,3) not null default 0,
  low_stock_alert numeric(12,3) not null default 5,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. PURCHASE INVOICES
create table if not exists public.purchase_invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vendor_id uuid references public.parties(id) on delete set null,
  vendor_name text not null,
  vendor_contact text default '',
  vendor_phone text default '',
  vendor_gstin text default '',
  vendor_address text default '',
  place_of_supply text not null,
  reverse_charge text not null default 'No',
  bill_no text not null,
  invoice_date date not null default current_date,
  due_date date,
  discount_mode text not null default '%',
  additional_charge_label text default 'Additional Charge',
  additional_charge numeric(12,2) not null default 0,
  subtotal numeric(12,2) not null default 0,
  total_discount numeric(12,2) not null default 0,
  total_taxable numeric(12,2) not null default 0,
  cgst_total numeric(12,2) not null default 0,
  sgst_total numeric(12,2) not null default 0,
  igst_total numeric(12,2) not null default 0,
  total_tax numeric(12,2) not null default 0,
  round_off_enabled boolean not null default true,
  round_off numeric(12,2) not null default 0,
  grand_total numeric(12,2) not null default 0,
  payment_type text not null default 'CREDIT',
  paid_amount numeric(12,2) not null default 0,
  balance_amount numeric(12,2) not null default 0,
  terms_title text default 'Terms and Conditions',
  terms_detail text default '',
  remarks text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.purchase_invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.purchase_invoices(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  sr_no integer not null default 1,
  product_id uuid references public.products(id) on delete set null,
  item_type text not null default 'product',
  product_name text not null,
  item_note text default '',
  hsn_sac text default '',
  qty numeric(12,3) not null default 1,
  uom text default 'PCS',
  price numeric(12,2) not null default 0,
  discount numeric(12,2) not null default 0,
  discount_type text not null default '%',
  discount_amount numeric(12,2) not null default 0,
  taxable_amount numeric(12,2) not null default 0,
  tax_rate numeric(5,2) not null default 0,
  cgst_amount numeric(12,2) not null default 0,
  sgst_amount numeric(12,2) not null default 0,
  igst_amount numeric(12,2) not null default 0,
  total_amount numeric(12,2) not null default 0
);

-- 5. SALES INVOICES
create table if not exists public.sales_invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  customer_id uuid references public.parties(id) on delete set null,
  customer_name text not null,
  customer_contact text default '',
  customer_phone text default '',
  customer_gstin text default '',
  customer_address text default '',
  ship_to_address text default '',
  place_of_supply text not null,
  reverse_charge text not null default 'No',
  invoice_type text not null default 'Regular',
  invoice_prefix text default '',
  invoice_number integer not null default 1,
  invoice_no_full text not null,
  invoice_date date not null default current_date,
  due_date date,
  delivery_mode text default '',
  show_bank_details boolean not null default false,
  discount_mode text not null default '%',
  additional_charge_label text default 'Additional Charge',
  additional_charge numeric(12,2) not null default 0,
  subtotal numeric(12,2) not null default 0,
  total_discount numeric(12,2) not null default 0,
  total_taxable numeric(12,2) not null default 0,
  cgst_total numeric(12,2) not null default 0,
  sgst_total numeric(12,2) not null default 0,
  igst_total numeric(12,2) not null default 0,
  total_tax numeric(12,2) not null default 0,
  round_off_enabled boolean not null default true,
  round_off numeric(12,2) not null default 0,
  grand_total numeric(12,2) not null default 0,
  payment_type text not null default 'CASH',
  received_amount numeric(12,2) not null default 0,
  balance_amount numeric(12,2) not null default 0,
  terms_title text default 'Terms and Conditions',
  terms_detail text default '',
  remarks text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.sales_invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.sales_invoices(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  sr_no integer not null default 1,
  product_id uuid references public.products(id) on delete set null,
  item_type text not null default 'product',
  product_name text not null,
  item_note text default '',
  hsn_sac text default '',
  qty numeric(12,3) not null default 1,
  uom text default 'PCS',
  price numeric(12,2) not null default 0,
  discount numeric(12,2) not null default 0,
  discount_type text not null default '%',
  discount_amount numeric(12,2) not null default 0,
  taxable_amount numeric(12,2) not null default 0,
  tax_rate numeric(5,2) not null default 0,
  cgst_amount numeric(12,2) not null default 0,
  sgst_amount numeric(12,2) not null default 0,
  igst_amount numeric(12,2) not null default 0,
  total_amount numeric(12,2) not null default 0
);

-- 6. STOCK MOVEMENTS (Audit Trail)
create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  qty_change numeric(12,3) not null,
  movement_type text not null check (movement_type in ('opening', 'purchase', 'sale', 'purchase_reversal', 'sale_reversal', 'manual')),
  reference_id uuid,
  note text default '',
  created_at timestamptz not null default now()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.companies enable row level security;
alter table public.parties enable row level security;
alter table public.products enable row level security;
alter table public.purchase_invoices enable row level security;
alter table public.purchase_invoice_items enable row level security;
alter table public.sales_invoices enable row level security;
alter table public.sales_invoice_items enable row level security;
alter table public.stock_movements enable row level security;

drop policy if exists "Users manage own company" on public.companies;
create policy "Users manage own company" on public.companies
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own parties" on public.parties;
create policy "Users manage own parties" on public.parties
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own products" on public.products;
create policy "Users manage own products" on public.products
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own purchase_invoices" on public.purchase_invoices;
create policy "Users manage own purchase_invoices" on public.purchase_invoices
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own purchase_invoice_items" on public.purchase_invoice_items;
create policy "Users manage own purchase_invoice_items" on public.purchase_invoice_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own sales_invoices" on public.sales_invoices;
create policy "Users manage own sales_invoices" on public.sales_invoices
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own sales_invoice_items" on public.sales_invoice_items;
create policy "Users manage own sales_invoice_items" on public.sales_invoice_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own stock_movements" on public.stock_movements;
create policy "Users manage own stock_movements" on public.stock_movements
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================================
-- ATOMIC INVENTORY RPC FUNCTIONS
-- ============================================================================

-- Create Purchase Invoice + Increase Product Stock
create or replace function public.create_purchase_invoice(
  p_header jsonb,
  p_items jsonb
) returns uuid
language plpgsql
security invoker
as $$
declare
  v_uid uuid := auth.uid();
  v_invoice_id uuid;
  v_item jsonb;
  v_pid uuid;
  v_qty numeric(12,3);
  v_itype text;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  insert into public.purchase_invoices (
    user_id, vendor_id, vendor_name, vendor_contact, vendor_phone, vendor_gstin,
    vendor_address, place_of_supply, reverse_charge, bill_no, invoice_date, due_date,
    discount_mode, additional_charge_label, additional_charge, subtotal, total_discount,
    total_taxable, cgst_total, sgst_total, igst_total, total_tax, round_off_enabled,
    round_off, grand_total, payment_type, paid_amount, balance_amount, terms_title,
    terms_detail, remarks
  ) values (
    v_uid,
    nullif(p_header->>'vendor_id', '')::uuid,
    p_header->>'vendor_name',
    coalesce(p_header->>'vendor_contact', ''),
    coalesce(p_header->>'vendor_phone', ''),
    coalesce(p_header->>'vendor_gstin', ''),
    coalesce(p_header->>'vendor_address', ''),
    p_header->>'place_of_supply',
    coalesce(p_header->>'reverse_charge', 'No'),
    p_header->>'bill_no',
    (p_header->>'invoice_date')::date,
    nullif(p_header->>'due_date', '')::date,
    coalesce(p_header->>'discount_mode', '%'),
    coalesce(p_header->>'additional_charge_label', 'Additional Charge'),
    coalesce((p_header->>'additional_charge')::numeric, 0),
    coalesce((p_header->>'subtotal')::numeric, 0),
    coalesce((p_header->>'total_discount')::numeric, 0),
    coalesce((p_header->>'total_taxable')::numeric, 0),
    coalesce((p_header->>'cgst_total')::numeric, 0),
    coalesce((p_header->>'sgst_total')::numeric, 0),
    coalesce((p_header->>'igst_total')::numeric, 0),
    coalesce((p_header->>'total_tax')::numeric, 0),
    coalesce((p_header->>'round_off_enabled')::boolean, true),
    coalesce((p_header->>'round_off')::numeric, 0),
    coalesce((p_header->>'grand_total')::numeric, 0),
    coalesce(p_header->>'payment_type', 'CREDIT'),
    coalesce((p_header->>'paid_amount')::numeric, 0),
    coalesce((p_header->>'balance_amount')::numeric, 0),
    coalesce(p_header->>'terms_title', 'Terms and Conditions'),
    coalesce(p_header->>'terms_detail', ''),
    coalesce(p_header->>'remarks', '')
  ) returning id into v_invoice_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_pid := nullif(v_item->>'product_id', '')::uuid;
    v_qty := coalesce((v_item->>'qty')::numeric, 0);
    v_itype := coalesce(v_item->>'item_type', 'product');

    insert into public.purchase_invoice_items (
      invoice_id, user_id, sr_no, product_id, item_type, product_name, item_note,
      hsn_sac, qty, uom, price, discount, discount_type, discount_amount,
      taxable_amount, tax_rate, cgst_amount, sgst_amount, igst_amount, total_amount
    ) values (
      v_invoice_id, v_uid,
      coalesce((v_item->>'sr_no')::integer, 1),
      v_pid, v_itype,
      v_item->>'product_name',
      coalesce(v_item->>'item_note', ''),
      coalesce(v_item->>'hsn_sac', ''),
      v_qty,
      coalesce(v_item->>'uom', 'PCS'),
      coalesce((v_item->>'price')::numeric, 0),
      coalesce((v_item->>'discount')::numeric, 0),
      coalesce(v_item->>'discount_type', '%'),
      coalesce((v_item->>'discount_amount')::numeric, 0),
      coalesce((v_item->>'taxable_amount')::numeric, 0),
      coalesce((v_item->>'tax_rate')::numeric, 0),
      coalesce((v_item->>'cgst_amount')::numeric, 0),
      coalesce((v_item->>'sgst_amount')::numeric, 0),
      coalesce((v_item->>'igst_amount')::numeric, 0),
      coalesce((v_item->>'total_amount')::numeric, 0)
    );

    if v_pid is not null and v_itype = 'product' and v_qty <> 0 then
      update public.products
        set stock_qty = stock_qty + v_qty,
            updated_at = now()
      where id = v_pid and user_id = v_uid;

      insert into public.stock_movements (user_id, product_id, qty_change, movement_type, reference_id, note)
      values (v_uid, v_pid, v_qty, 'purchase', v_invoice_id, 'Purchase Bill ' || (p_header->>'bill_no'));
    end if;
  end loop;

  return v_invoice_id;
end;
$$;

-- Delete Purchase Invoice + Reverse Stock
create or replace function public.delete_purchase_invoice(p_invoice_id uuid)
returns void
language plpgsql
security invoker
as $$
declare
  v_uid uuid := auth.uid();
  r record;
begin
  for r in
    select product_id, qty, item_type
    from public.purchase_invoice_items
    where invoice_id = p_invoice_id and user_id = v_uid
  loop
    if r.product_id is not null and r.item_type = 'product' and r.qty <> 0 then
      update public.products
        set stock_qty = stock_qty - r.qty,
            updated_at = now()
      where id = r.product_id and user_id = v_uid;

      insert into public.stock_movements (user_id, product_id, qty_change, movement_type, reference_id, note)
      values (v_uid, r.product_id, -r.qty, 'purchase_reversal', p_invoice_id, 'Deleted Purchase Invoice');
    end if;
  end loop;

  delete from public.purchase_invoices where id = p_invoice_id and user_id = v_uid;
end;
$$;

-- Create Sales Invoice + Reduce Product Stock + Advance Invoice Counter
create or replace function public.create_sales_invoice(
  p_header jsonb,
  p_items jsonb
) returns uuid
language plpgsql
security invoker
as $$
declare
  v_uid uuid := auth.uid();
  v_invoice_id uuid;
  v_inv_num integer := coalesce((p_header->>'invoice_number')::integer, 1);
  v_item jsonb;
  v_pid uuid;
  v_qty numeric(12,3);
  v_itype text;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  insert into public.sales_invoices (
    user_id, customer_id, customer_name, customer_contact, customer_phone,
    customer_gstin, customer_address, ship_to_address, place_of_supply,
    reverse_charge, invoice_type, invoice_prefix, invoice_number, invoice_no_full,
    invoice_date, due_date, delivery_mode, show_bank_details, discount_mode,
    additional_charge_label, additional_charge, subtotal, total_discount,
    total_taxable, cgst_total, sgst_total, igst_total, total_tax, round_off_enabled,
    round_off, grand_total, payment_type, received_amount, balance_amount,
    terms_title, terms_detail, remarks
  ) values (
    v_uid,
    nullif(p_header->>'customer_id', '')::uuid,
    p_header->>'customer_name',
    coalesce(p_header->>'customer_contact', ''),
    coalesce(p_header->>'customer_phone', ''),
    coalesce(p_header->>'customer_gstin', ''),
    coalesce(p_header->>'customer_address', ''),
    coalesce(p_header->>'ship_to_address', ''),
    p_header->>'place_of_supply',
    coalesce(p_header->>'reverse_charge', 'No'),
    coalesce(p_header->>'invoice_type', 'Regular'),
    coalesce(p_header->>'invoice_prefix', ''),
    v_inv_num,
    p_header->>'invoice_no_full',
    (p_header->>'invoice_date')::date,
    nullif(p_header->>'due_date', '')::date,
    coalesce(p_header->>'delivery_mode', ''),
    coalesce((p_header->>'show_bank_details')::boolean, false),
    coalesce(p_header->>'discount_mode', '%'),
    coalesce(p_header->>'additional_charge_label', 'Additional Charge'),
    coalesce((p_header->>'additional_charge')::numeric, 0),
    coalesce((p_header->>'subtotal')::numeric, 0),
    coalesce((p_header->>'total_discount')::numeric, 0),
    coalesce((p_header->>'total_taxable')::numeric, 0),
    coalesce((p_header->>'cgst_total')::numeric, 0),
    coalesce((p_header->>'sgst_total')::numeric, 0),
    coalesce((p_header->>'igst_total')::numeric, 0),
    coalesce((p_header->>'total_tax')::numeric, 0),
    coalesce((p_header->>'round_off_enabled')::boolean, true),
    coalesce((p_header->>'round_off')::numeric, 0),
    coalesce((p_header->>'grand_total')::numeric, 0),
    coalesce(p_header->>'payment_type', 'CASH'),
    coalesce((p_header->>'received_amount')::numeric, 0),
    coalesce((p_header->>'balance_amount')::numeric, 0),
    coalesce(p_header->>'terms_title', 'Terms and Conditions'),
    coalesce(p_header->>'terms_detail', ''),
    coalesce(p_header->>'remarks', '')
  ) returning id into v_invoice_id;

  update public.companies
    set next_invoice_no = greatest(next_invoice_no, v_inv_num + 1),
        updated_at = now()
  where user_id = v_uid;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_pid := nullif(v_item->>'product_id', '')::uuid;
    v_qty := coalesce((v_item->>'qty')::numeric, 0);
    v_itype := coalesce(v_item->>'item_type', 'product');

    insert into public.sales_invoice_items (
      invoice_id, user_id, sr_no, product_id, item_type, product_name, item_note,
      hsn_sac, qty, uom, price, discount, discount_type, discount_amount,
      taxable_amount, tax_rate, cgst_amount, sgst_amount, igst_amount, total_amount
    ) values (
      v_invoice_id, v_uid,
      coalesce((v_item->>'sr_no')::integer, 1),
      v_pid, v_itype,
      v_item->>'product_name',
      coalesce(v_item->>'item_note', ''),
      coalesce(v_item->>'hsn_sac', ''),
      v_qty,
      coalesce(v_item->>'uom', 'PCS'),
      coalesce((v_item->>'price')::numeric, 0),
      coalesce((v_item->>'discount')::numeric, 0),
      coalesce(v_item->>'discount_type', '%'),
      coalesce((v_item->>'discount_amount')::numeric, 0),
      coalesce((v_item->>'taxable_amount')::numeric, 0),
      coalesce((v_item->>'tax_rate')::numeric, 0),
      coalesce((v_item->>'cgst_amount')::numeric, 0),
      coalesce((v_item->>'sgst_amount')::numeric, 0),
      coalesce((v_item->>'igst_amount')::numeric, 0),
      coalesce((v_item->>'total_amount')::numeric, 0)
    );

    if v_pid is not null and v_itype = 'product' and v_qty <> 0 then
      update public.products
        set stock_qty = stock_qty - v_qty,
            updated_at = now()
      where id = v_pid and user_id = v_uid;

      insert into public.stock_movements (user_id, product_id, qty_change, movement_type, reference_id, note)
      values (v_uid, v_pid, -v_qty, 'sale', v_invoice_id, 'Sales Invoice ' || (p_header->>'invoice_no_full'));
    end if;
  end loop;

  return v_invoice_id;
end;
$$;

-- Delete Sales Invoice + Restore Stock
create or replace function public.delete_sales_invoice(p_invoice_id uuid)
returns void
language plpgsql
security invoker
as $$
declare
  v_uid uuid := auth.uid();
  r record;
begin
  for r in
    select product_id, qty, item_type
    from public.sales_invoice_items
    where invoice_id = p_invoice_id and user_id = v_uid
  loop
    if r.product_id is not null and r.item_type = 'product' and r.qty <> 0 then
      update public.products
        set stock_qty = stock_qty + r.qty,
            updated_at = now()
      where id = r.product_id and user_id = v_uid;

      insert into public.stock_movements (user_id, product_id, qty_change, movement_type, reference_id, note)
      values (v_uid, r.product_id, r.qty, 'sale_reversal', p_invoice_id, 'Deleted Sales Invoice');
    end if;
  end loop;

  delete from public.sales_invoices where id = p_invoice_id and user_id = v_uid;
end;
$$;

-- ============================================================================
-- STORAGE BUCKET FOR COMPANY LOGOS
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('logos', 'logos', true)
on conflict (id) do update set public = true;

drop policy if exists "Public can view logos" on storage.objects;
create policy "Public can view logos" on storage.objects
  for select using (bucket_id = 'logos');

drop policy if exists "Users upload own logo" on storage.objects;
create policy "Users upload own logo" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'logos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users update own logo" on storage.objects;
create policy "Users update own logo" on storage.objects
  for update to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users delete own logo" on storage.objects;
create policy "Users delete own logo" on storage.objects
  for delete to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================================
-- DELETE MY ACCOUNT (removes auth user; all data cascades via foreign keys)
-- ============================================================================
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;
  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
