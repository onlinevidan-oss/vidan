-- ============================================================
-- 0063_product_bundles.sql
--   БАРААНЫ БАГЦ (эзэн, 2026-12-14; "VIDAN.MN онлайн борлуулалтыг нэмэх
--   6 сарын хөтөлбөр" 4.4 — Шинэ жилийн багц 55,100₮)
--
--   Багц = тусдаа бараа (өөрийн нэр, үнэ, зураг, "Багц" ангилал). Зарагдахад
--   БҮРЭЛДЭХҮҮН бараа бүрийн үлдэгдлээс шууд хасагдана ("шууд л
--   үлдэгдлээс бүгд хасагддаг байх").
--     · product_bundle_items — багц ↔ бүрэлдэхүүн, тоо, и-баримтын нэгж үнэ
--       (хөтөлбөрийн үнэ; нийлбэр нь багцын үнэтэй тэнцүү).
--     · products.is_bundle — багц эсэх (trigger-ээр).
--     · Багцын stock = min(бүрэлдэхүүн бүрээс бүрдэх тоо) — гараар засагдахгүй,
--       жимсний нөөцийн (0053) адил trigger-ээр дахин тооцогдоно.
--     · product_stock_parts(id) — нэг ширхэг зарагдахад аль бараанаас хэдэн
--       нэгж хасагдах: энгийн → өөрөө ×1, жимс → нөөц ×unit, багц →
--       бүрэлдэхүүн бүр (жимс бол түүний нөөц). place_order ба
--       release_stale_orders үүгээр хасаж/буцаана.
--     · Хөдөлгөөн (stock_movements) бүрэлдэхүүн дээр бичигдэнэ; багц дээр хориотой.
--   Бусад урсгал (НӨАТ, хүргэлт, хөнгөлөлт, эрх) өөрчлөгдөхгүй: багц
--   сагсанд нэг ширхэг бараа шиг тоологдоно.
-- ============================================================

-- ---------- 1) Схем ----------
alter table public.products
  add column if not exists is_bundle boolean not null default false;

create table if not exists public.product_bundle_items (
  bundle_id     uuid not null references public.products(id) on delete cascade,
  component_id  uuid not null references public.products(id) on delete restrict,
  quantity      int  not null check (quantity > 0),
  receipt_price bigint not null check (receipt_price >= 0),
  sort_order    int  not null default 0,
  primary key (bundle_id, component_id),
  constraint product_bundle_items_not_self check (bundle_id <> component_id)
);
comment on column public.product_bundle_items.receipt_price is
  'И-баримтад бүрэлдэхүүн барааны нэгж үнэ (багцын үнийг хуваарилах жин)';

alter table public.product_bundle_items enable row level security;
drop policy if exists "Bundle items: public read" on public.product_bundle_items;
create policy "Bundle items: public read" on public.product_bundle_items
  for select using (true);
drop policy if exists "Bundle items: staff write" on public.product_bundle_items;
create policy "Bundle items: staff write" on public.product_bundle_items
  for all using (public.is_staff()) with check (public.is_staff());

-- ---------- 2) Багцын үлдэгдэл ----------
create or replace function public.bundle_stock(p_bundle uuid)
returns int
language sql
stable
set search_path = public, pg_temp
as $$
  select min(floor(s.stock::numeric / (bi.quantity * c.stock_unit_qty)))::int
    from public.product_bundle_items bi
    join public.products c on c.id = bi.component_id
    join public.products s on s.id = coalesce(c.stock_source_id, c.id)
   where bi.bundle_id = p_bundle;
$$;

-- Нэг ширхэг зарагдахад хасагдах нөөц (source_id) ба нэгж (units)
create or replace function public.product_stock_parts(p_product uuid)
returns table (source_id uuid, units int)
language sql
stable
set search_path = public, pg_temp
as $$
  select coalesce(c.stock_source_id, c.id), bi.quantity * c.stock_unit_qty
    from public.product_bundle_items bi
    join public.products c on c.id = bi.component_id
   where bi.bundle_id = p_product
  union all
  select coalesce(p.stock_source_id, p.id), p.stock_unit_qty
    from public.products p
   where p.id = p_product
     and not exists (select 1 from public.product_bundle_items bi where bi.bundle_id = p_product);
$$;

-- Эрхийг ХАСАХГҮЙ: products-ийн trigger-ээс дуудагддаг тул ажилтан админаас
-- багц засахад (authenticated эрхээр) ажиллах ёстой. Зөвхөн нийтэд ил
-- мэдээлэл (бүрэлдэхүүн, тоо) уншина.

-- ---------- 3) Бүрэлдэхүүний дүрэм + is_bundle, үлдэгдэл шинэчлэх ----------
create or replace function public.product_bundle_items_check()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  -- Багц доторх багц, нөөцтэй (жимсний савлагаа) барааг багц болгохыг хориглоно
  if exists (select 1 from public.product_bundle_items where bundle_id = new.component_id) then
    raise exception 'BUNDLE_OF_BUNDLE' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.product_bundle_items where component_id = new.bundle_id) then
    raise exception 'BUNDLE_OF_BUNDLE' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.products where id = new.bundle_id and stock_source_id is not null) then
    raise exception 'POOLED_BUNDLE' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists product_bundle_items_check on public.product_bundle_items;
create trigger product_bundle_items_check
  before insert or update on public.product_bundle_items
  for each row execute function public.product_bundle_items_check();

create or replace function public.product_bundle_items_sync()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  update public.products p
     set is_bundle = exists (select 1 from public.product_bundle_items bi where bi.bundle_id = p.id),
         stock = p.stock
   where p.id in (coalesce(new.bundle_id, old.bundle_id), coalesce(old.bundle_id, new.bundle_id));
  return null;
end $$;

drop trigger if exists product_bundle_items_sync on public.product_bundle_items;
create trigger product_bundle_items_sync
  after insert or update or delete on public.product_bundle_items
  for each row execute function public.product_bundle_items_sync();

-- ---------- 4) Үлдэгдэл тооцох trigger-үүд (0053-ын өргөтгөл) ----------
CREATE OR REPLACE FUNCTION public.products_pooled_stock()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_pool_stock int;
  v_pool_src uuid;
begin
  if new.stock_source_id is not null then
    select stock, stock_source_id into v_pool_stock, v_pool_src
      from public.products where id = new.stock_source_id;
    if v_pool_src is not null then
      raise exception 'POOL_OF_POOL' using errcode = 'P0001';
    end if;
    new.stock := floor(coalesce(v_pool_stock, 0)::numeric / new.stock_unit_qty)::int;
  elsif new.is_bundle then
    -- 0063: багцын үлдэгдэл = бүрэлдэхүүн бүрээс хэдэн багц бүрдэх вэ (min)
    new.stock := coalesce(public.bundle_stock(new.id), 0);
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.products_pool_sync()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.stock is distinct from old.stock then
    update public.products set stock = stock where stock_source_id = new.id;
    -- 0063: энэ бараа (эсвэл энэ нөөцөөс тооцогддог бараа) орсон багцууд
    if not new.is_bundle then
      update public.products b set stock = b.stock
       where b.is_bundle
         and exists (select 1 from public.product_bundle_items bi
                       join public.products c on c.id = bi.component_id
                      where bi.bundle_id = b.id
                        and (c.id = new.id or c.stock_source_id = new.id));
    end if;
  end if;
  return null;
end $function$;

CREATE OR REPLACE FUNCTION public.stock_movements_no_pooled()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if exists (select 1 from public.products
              where id = new.product_id and stock_source_id is not null) then
    raise exception 'POOLED_PRODUCT' using errcode = 'P0001';
  end if;
  -- 0063: багцын үлдэгдэл бүрэлдэхүүнээсээ тооцогдоно — хөдөлгөөн бүрэлдэхүүн дээр
  if exists (select 1 from public.products where id = new.product_id and is_bundle) then
    raise exception 'BUNDLE_PRODUCT' using errcode = 'P0001';
  end if;
  return new;
end $function$;

-- ---------- 5) Захиалга — бүрэлдэхүүн бүрээс хасна ----------
CREATE OR REPLACE FUNCTION public.place_order(p_address_id uuid, p_payment_method text, p_items jsonb, p_driver_notes text DEFAULT NULL::text, p_promo_code text DEFAULT NULL::text, p_no_shipping boolean DEFAULT false)
 RETURNS TABLE(order_id uuid, order_number text, total bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_item jsonb;
  v_pid uuid;
  v_qty int;
  v_subtotal bigint := 0;
  v_item_count int := 0;
  v_totals record;
  v_order_id uuid;
  v_order_number text;
  v_rowcount int;
  v_address_owner uuid;
  v_promo record;
  v_discount bigint := 0;
  v_promo_disc bigint := 0;
  v_promo_id uuid;
  v_code text;
  v_card record;
  v_voucher record;
  v_voucher_bal bigint := 0;
  v_voucher_amt bigint := 0;
  v_src uuid;
  v_unit int;
  v_price bigint;
  v_brand text;
  v_fruit_sub bigint := 0;
  v_fruit_min bigint;
  v_is_box boolean;
  v_boxes int := 0;
  v_part record;
begin
  if v_user_id is null then
    raise exception 'AUTH_REQUIRED' using errcode = 'P0001';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_CART' using errcode = 'P0001';
  end if;
  if p_address_id is not null then
    select user_id into v_address_owner from public.addresses where id = p_address_id;
    if v_address_owner is null or v_address_owner <> v_user_id then
      raise exception 'INVALID_ADDRESS' using errcode = 'P0001';
    end if;
  end if;
  if p_payment_method not in ('qpay','card','cash','toki','socialpay','invoice') then
    raise exception 'INVALID_PAYMENT_METHOD' using errcode = 'P0001';
  end if;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_pid := (v_item->>'product_id')::uuid;
    v_qty := (v_item->>'quantity')::int;
    if v_qty <= 0 then
      raise exception 'INVALID_QUANTITY' using errcode = 'P0001';
    end if;

    -- 0053: нөөцтэй (stock_source_id) бараа өөрийн биш нөөцийнхөө
    -- үлдэгдлээс stock_unit_qty-аар үржүүлж хасагдана (жимс: 0.5кг нэгж).
    v_src := null;
    select coalesce(p.stock_source_id, p.id), p.stock_unit_qty, p.price, b.slug, p.shipping_box
      into v_src, v_unit, v_price, v_brand, v_is_box
      from public.products p
      left join public.brands b on b.id = p.brand_id
     where p.id = v_pid and p.is_active = true;
    if v_src is null then
      raise exception 'INSUFFICIENT_STOCK:%', v_pid using errcode = 'P0001';
    end if;

    -- 0063: хасах нөөцийг product_stock_parts тодорхойлно — энгийн бараа
    -- өөрөөсөө, жимс нөөцөөсөө (0053), БАГЦ бүрэлдэхүүн бараа бүрээсээ.
    for v_part in select * from public.product_stock_parts(v_pid) loop
      update public.products
        set stock = stock - v_qty * v_part.units
        where id = v_part.source_id and stock >= v_qty * v_part.units;

      get diagnostics v_rowcount = row_count;
      if v_rowcount = 0 then
        raise exception 'INSUFFICIENT_STOCK:%', v_pid using errcode = 'P0001';
      end if;
    end loop;

    v_subtotal := v_subtotal + v_price * v_qty;
    if v_brand = 'vidan-fruit' then
      v_fruit_sub := v_fruit_sub + v_price * v_qty;
    end if;
    -- 0054: бүтэн хайрцаг хүргэлтэд тусад нь тоологдоно
    if v_is_box then
      v_boxes := v_boxes + v_qty;
    else
      v_item_count := v_item_count + v_qty;
    end if;
  end loop;

  -- 0054: эхний хайрцаг энгийн нэг ширхэг шиг (ширхгийн шатлалд) орно,
  -- дараагийн хайрцаг бүр calc_order_totals-д fruit_box_extra_fee нэмнэ
  if v_boxes > 0 then
    v_item_count := v_item_count + 1;
  end if;

  -- Жимсний доод дүн (эзэн, 2026-11-18): сагсан дахь ЖИМСНИЙ барааны дүн
  -- дангаараа 40,000₮ хүрэх ёстой. Ажилтан үл хамаарна (0030-тай ижил).
  if v_fruit_sub > 0 and not public.is_staff() then
    select coalesce((value->>'fruit_min_order_amount')::bigint, 40000)
      into v_fruit_min
      from public.site_settings where key = 'commerce';
    if v_fruit_sub < coalesce(v_fruit_min, 40000) then
      raise exception 'FRUIT_MIN_ORDER_NOT_MET' using errcode = 'P0001';
    end if;
  end if;

  v_code := nullif(btrim(coalesce(p_promo_code, '')), '');

  -- ---------- ЭРХИЙН БИЧИГ ----------
  -- Мөрийг түгжинэ: зэрэг хоёр захиалга нэг үлдэгдлийг давхар зарцуулахгүй
  -- Код байхгүй үед ч ажиллуулна — record хоосон (null) утгаар оноогдоно
  select * into v_voucher from public.gift_vouchers g
   where v_code is not null and g.code = upper(v_code)
   for update;

  if v_voucher.id is not null then
    if not v_voucher.is_active then
      raise exception 'VOUCHER_INVALID:INACTIVE' using errcode = 'P0001';
    end if;
    if v_voucher.ends_at is not null and now() > v_voucher.ends_at then
      raise exception 'VOUCHER_INVALID:EXPIRED' using errcode = 'P0001';
    end if;
    if v_voucher.user_id is not null and v_voucher.user_id <> v_user_id then
      raise exception 'VOUCHER_INVALID:OTHER_USER' using errcode = 'P0001';
    end if;
    v_voucher_bal := public.gift_voucher_balance(v_voucher.id);
    if v_voucher_bal <= 0 then
      raise exception 'VOUCHER_INVALID:EMPTY' using errcode = 'P0001';
    end if;
  elsif v_code is not null then
    -- ---------- ПРОМО КОД ----------
    select * into v_promo
      from public.validate_promo(v_code, v_user_id, v_subtotal);
    if not v_promo.valid then
      raise exception 'PROMO_INVALID:%', v_promo.error using errcode = 'P0001';
    end if;
    v_promo_disc := v_promo.discount;
    v_promo_id := v_promo.promo_id;
  end if;

  -- ---------- КАРТ (QR-аар идэвхжүүлсэн) ----------
  -- Эрхийн бичигтэй захиалгад карт хэрэгжихгүй (эзэн, 2026-11-09) —
  -- картын нэг удаагийн эрх зарцуулагдахгүй, дараагийн захиалгад үлдэнэ.
  -- Хэрэглэгчийг null болгож дуудна — мөр буцахгүй, record хоосон оноогдоно.
  select * into v_card
    from public.card_discount_for(
      case when v_voucher.id is null then v_user_id end, v_subtotal, true);
  if v_card.promo_id is not null then
    v_card.discount := least(v_card.discount, v_subtotal - v_promo_disc);
  end if;
  v_discount := v_promo_disc + coalesce(greatest(v_card.discount, 0), 0);

  select * into v_totals
    from public.calc_order_totals(v_subtotal, v_item_count, v_discount, greatest(v_boxes - 1, 0));

  -- 0055: ажилтан өөрсдийн хүргэлтээр хүргэх захиалга шивэхэд хүргэлтгүй.
  -- Зөвхөн ажилтан (is_staff — жимсний ажилтан ороогүй); бусдад алдаа.
  if coalesce(p_no_shipping, false) then
    if not public.is_staff() then
      raise exception 'NO_SHIPPING_FORBIDDEN' using errcode = 'P0001';
    end if;
    v_totals.total    := v_totals.total - v_totals.shipping - v_totals.tax;
    v_totals.shipping := 0;
    v_totals.tax      := 0;
  end if;

  -- Эрхийн бичиг НИЙТ дүнгээс (хүргэлт, НӨАТ орно)
  if v_voucher.id is not null then
    v_voucher_amt := least(v_voucher_bal, v_totals.total);
  end if;

  insert into public.orders (
    user_id, address_id, status, payment_method, payment_status,
    subtotal, discount, shipping, tax, total, promo_code, driver_notes,
    voucher_amount, invoice_due_at
  )
  values (
    v_user_id, p_address_id, 'new', p_payment_method, 'pending',
    v_totals.subtotal, v_totals.discount, v_totals.shipping, v_totals.tax,
    v_totals.total - v_voucher_amt,
    case when v_voucher.id is null then v_code end,
    p_driver_notes,
    v_voucher_amt,
    -- Нэхэмжлэлийн захиалга: 24 цаг (шөнө таарвал өглөөний 09:00 хүртэл)
    case when p_payment_method = 'invoice' then public.invoice_due_at(now()) end
  )
  returning id, public.orders.order_number into v_order_id, v_order_number;

  insert into public.order_items (order_id, product_id, product_name, product_sku, quantity, unit_price, subtotal)
  select v_order_id, p.id, p.name_mn, p.sku,
    (item->>'quantity')::int, p.price, p.price * (item->>'quantity')::int
  from jsonb_array_elements(p_items) item
  join public.products p on p.id = (item->>'product_id')::uuid;

  -- Нөөцтэй бараа бол хөдөлгөөн нөөцөн дээр, нэгжээр (0053)
  insert into public.stock_movements (product_id, kind, quantity, order_id, note, created_by)
  select sp.source_id,
         'out',
         -((item->>'quantity')::int * sp.units),
         v_order_id,
         'Захиалга ' || v_order_number
           || case when sp.source_id <> p.id
                   then ' · ' || p.name_mn || ' ×' || (item->>'quantity') else '' end,
         v_user_id
  from jsonb_array_elements(p_items) item
  join public.products p on p.id = (item->>'product_id')::uuid
  cross join lateral public.product_stock_parts(p.id) sp;

  if v_promo_id is not null then
    insert into public.promo_redemptions (promo_id, order_id, user_id, discount)
    values (v_promo_id, v_order_id, v_user_id, v_promo_disc);

    update public.promotions
       set usage_count = usage_count + 1
     where id = v_promo_id;
  end if;

  if v_card.promo_id is not null and v_card.discount > 0 then
    insert into public.promo_redemptions (promo_id, order_id, user_id, discount)
    values (v_card.promo_id, v_order_id, v_user_id, v_card.discount);

    update public.promotions
       set usage_count = usage_count + 1
     where id = v_card.promo_id;
  end if;

  if v_voucher_amt > 0 then
    update public.gift_vouchers
       set user_id = coalesce(user_id, v_user_id)
     where id = v_voucher.id;

    insert into public.gift_voucher_uses (voucher_id, order_id, user_id, amount)
    values (v_voucher.id, v_order_id, v_user_id, v_voucher_amt);
  end if;

  insert into public.order_events (order_id, event_type, description)
  values (v_order_id, 'created', 'Захиалга үүссэн');

  if p_payment_method = 'invoice' then
    insert into public.order_events (order_id, event_type, description)
    values (v_order_id, 'invoice_created',
            'Байгууллагын нэхэмжлэл үүссэн — 24 цагийн дотор төлөгдөх ёстой');
  end if;

  if v_voucher_amt > 0 then
    insert into public.order_events (order_id, event_type, description)
    values (v_order_id, 'voucher_applied',
            'Эрхийн бичиг ' || v_voucher.code || ': ' || v_voucher_amt || '₮');
  end if;

  return query select v_order_id, v_order_number, v_totals.total - v_voucher_amt;
end $function$;

-- ---------- 6) Төлөгдөөгүй захиалга цуцлах — бүрэлдэхүүн бүрт буцаана ----------
CREATE OR REPLACE FUNCTION public.release_stale_orders(p_minutes integer DEFAULT 120)
 RETURNS TABLE(released_orders integer, restored_units integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_orders int := 0;
  v_units  int := 0;
  v_cutoff timestamptz := now() - make_interval(mins => greatest(p_minutes, 1));
  v_ub_hour int := extract(hour from (now() at time zone 'Asia/Ulaanbaatar'));
begin
  -- ШӨНИЙН ХАМГААЛАЛТ (0039): 22:00–09:00 хооронд юу ч цуцлахгүй.
  if v_ub_hour >= 22 or v_ub_hour < 9 then
    return query select 0, 0;
    return;
  end if;

  drop table if exists _stale;
  create temp table _stale on commit drop as
  select id, order_number, (payment_method = 'invoice') as is_invoice
    from public.orders
   where payment_status = 'pending'
     and status <> 'cancelled'
     and (
       (payment_method is distinct from 'invoice' and created_at < v_cutoff)
       or (payment_method = 'invoice'
           and coalesce(invoice_due_at, created_at + interval '24 hours') <= now())
     );

  if not exists (select 1 from _stale) then
    return query select 0, 0;
    return;
  end if;

  -- 1) Нөөцийг буцаана
  -- 0063: багц бол бүрэлдэхүүн бараа бүрт нь буцаана (product_stock_parts)
  with back as (
    select sp.source_id as pid,
           sum(oi.quantity * sp.units)::int as qty
      from public.order_items oi
      join _stale s on s.id = oi.order_id
      cross join lateral public.product_stock_parts(oi.product_id) sp
     where oi.product_id is not null
     group by 1
  )
  update public.products p
     set stock = p.stock + b.qty,
         updated_at = now()
    from back b
   where p.id = b.pid;

  select coalesce(sum(oi.quantity), 0)::int into v_units
    from public.order_items oi
    join _stale s on s.id = oi.order_id
   where oi.product_id is not null;

  -- 2) Хөдөлгөөнд бүртгэнэ
  if to_regclass('public.stock_movements') is not null then
    insert into public.stock_movements (product_id, kind, quantity, order_id, note)
    select sp.source_id, 'in',
           oi.quantity * sp.units, s.id,
           'Төлөгдөөгүй захиалга цуцлагдав ' || s.order_number
      from public.order_items oi
      join _stale s on s.id = oi.order_id
      cross join lateral public.product_stock_parts(oi.product_id) sp
     where oi.product_id is not null;
  end if;

  -- 3) Захиалгыг цуцална
  update public.orders o
     set status = 'cancelled',
         payment_status = 'failed',
         cancelled_at = now(),
         cancelled_reason = case when s.is_invoice
           then 'Нэхэмжлэлийн төлбөр 24 цагийн дотор баталгаажаагүй тул автоматаар цуцлагдав'
           else 'Төлбөр хийгдээгүй тул автоматаар цуцлагдав' end,
         updated_at = now()
    from _stale s
   where o.id = s.id;

  get diagnostics v_orders = row_count;

  insert into public.order_events (order_id, event_type, description)
  select s.id, 'cancelled',
         case when s.is_invoice
           then 'Нэхэмжлэлийн төлбөр 24 цагийн дотор баталгаажаагүй тул автоматаар цуцлагдаж, нөөц буцаагдав'
           else 'Төлбөр ' || p_minutes || ' минутын дотор хийгдээгүй тул автоматаар цуцлагдаж, нөөц буцаагдав' end
    from _stale s;

  return query select v_orders, v_units;
end $function$;

-- ---------- 7) "Багц" ангилал ба Шинэ жилийн багц (ИДЭВХГҮЙ) ----------
-- Хөтөлбөр 4.4: Хүрэн манжингийн салат 520г, Амтат салат 520г, Өргөст хэмх
-- 720г, Аджика 180г, Өргөст хэмх 920г, Хүрэн манжин, алимтай нухаш 720г,
-- Польш алим 3кг — 55,100₮ (хөтөлбөрийн 5-р хүснэгтийн үнийн нийлбэр).
-- Эзэн (12-14): 12.21-нд нээж 12.30 дуустал зарна — доорх (9) cron
-- автоматаар идэвхжүүлж/хаана (ангилал ч мөн — идэвхгүй ангилал барааг
-- RLS-ээр нуудаг). 2 багц (110,200₮) нь 100,000₮-ийн босгоор хүргэлт үнэгүй.
insert into public.categories (name_mn, slug, emoji, sort_order, is_active)
values ('Багц', 'bagts', '🎁', 9, false)
on conflict (slug) do nothing;

insert into public.products (
  sku, name_mn, slug, short_description, description, price, stock,
  brand_id, category_id, classification_code, is_active, is_new
)
select 'VIDAN057', 'Шинэ жилийн багц', 'shine-jiliin-bagts',
       'Баярын ширээнд — VIDAN-ы 6 нэр төрлийн бүтээгдэхүүн, 3кг Польш алимтай багц. 2 багц авбал хүргэлт үнэгүй.',
       E'Багцад орох бүтээгдэхүүн:\n'
         || E'Хүрэн манжингийн салат 520г\n'
         || E'Амтат салат 520г\n'
         || E'Өргөст хэмх 720г\n'
         || E'Өргөст хэмх 920г\n'
         || E'Аджика 180г\n'
         || E'Хүрэн манжин, алимтай нухаш 720г\n'
         || E'Польш алим 3кг\n'
         || 'Баярын хайрцаг, мэндчилгээний карттай.',
       55100, 0,
       (select id from public.brands where slug = 'vidan'),
       (select id from public.categories where slug = 'bagts'),
       '2399170', false, true
where not exists (select 1 from public.products where slug = 'shine-jiliin-bagts');

insert into public.product_bundle_items (bundle_id, component_id, quantity, receipt_price, sort_order)
select b.id, c.id, x.qty, x.price, x.ord
  from (values
    ('huren-manjin-salat-520g',       1, 4800, 1),
    ('amtat-salat-520g',              1, 3900, 2),
    ('orgost-hemh-720g',              1, 6200, 3),
    ('orgost-hemh-900g',              1, 7200, 4),
    ('adjika-180g',                   1, 3500, 5),
    ('huren-manjin-alim-nuhash-720g', 1, 5800, 6),
    ('polsh-alim-1kg',                3, 7900, 7)
  ) as x(slug, qty, price, ord)
  join public.products c on c.slug = x.slug
  join public.products b on b.slug = 'shine-jiliin-bagts'
on conflict (bundle_id, component_id) do nothing;

do $$
declare v_sum bigint; v_price bigint; v_n int;
begin
  select sum(bi.quantity * bi.receipt_price), max(b.price), count(*)
    into v_sum, v_price, v_n
    from public.product_bundle_items bi
    join public.products b on b.id = bi.bundle_id
   where b.slug = 'shine-jiliin-bagts';
  if v_n <> 7 or v_sum <> v_price then
    raise exception 'Шинэ жилийн багц: % бүрэлдэхүүн, нийлбэр % ≠ үнэ %', v_n, v_sum, v_price;
  end if;
end $$;

-- ---------- 8) Жимсний тал (0048) — жимстэй багцын захиалга ----------
-- Эзэн (12-14): багцын алим жимсний компанийнх тул захиалга жимсний
-- админд бас харагдана ("Шивсэн" тэмдэглэх эрх ч мөн).
create or replace function public.order_has_fruit(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.order_items oi
      join public.products p on p.id = oi.product_id
      join public.brands b on b.id = p.brand_id
     where oi.order_id = p_order_id and b.slug = 'vidan-fruit'
  ) or exists (
    select 1
      from public.order_items oi
      join public.product_bundle_items bi on bi.bundle_id = oi.product_id
      join public.products c on c.id = bi.component_id
      join public.brands b on b.id = c.brand_id
     where oi.order_id = p_order_id and b.slug = 'vidan-fruit'
  );
$$;

-- ---------- 9) Худалдааны хугацаа: 2026-12-21 00:00 … 12-30 24:00 (УБ) ----------
-- pg_cron нь UTC: УБ 12-21 00:00 = UTC 12-20 16:00; УБ 12-31 00:00 = UTC 12-30 16:00.
-- Нэг удаагийн ажил — гүйцэтгээд өөрийгөө устгана (дараа жил дахин асахгүй).
select cron.unschedule('bundle-new-year-open')
where exists (select 1 from cron.job where jobname = 'bundle-new-year-open');
select cron.unschedule('bundle-new-year-close')
where exists (select 1 from cron.job where jobname = 'bundle-new-year-close');

select cron.schedule(
  'bundle-new-year-open',
  '0 16 20 12 *',
  $job$
    update public.categories set is_active = true
     where slug = 'bagts' and now() < timestamptz '2026-12-31 00:00+08';
    update public.products set is_active = true
     where slug = 'shine-jiliin-bagts' and now() < timestamptz '2026-12-31 00:00+08';
    select cron.unschedule('bundle-new-year-open');
  $job$
);

select cron.schedule(
  'bundle-new-year-close',
  '0 16 30 12 *',
  $job$
    update public.products set is_active = false where slug = 'shine-jiliin-bagts';
    update public.categories set is_active = false
     where slug = 'bagts'
       and not exists (select 1 from public.products p
                         join public.categories c on c.id = p.category_id
                        where c.slug = 'bagts' and p.is_active);
    select cron.unschedule('bundle-new-year-close');
  $job$
);
