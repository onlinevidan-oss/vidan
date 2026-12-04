-- ============================================================
-- 0058_free_shipping_flag_fifth_order.sql
--   "VIDAN.MN онлайн борлуулалтыг нэмэх 6 сарын хөтөлбөр" (2026.11.26)
--
--   1) orders.free_shipping — захиалга ҮҮСЭХ үед 100,000₮-ийн босгоор
--      хүргэлт үнэгүй болсон эсэх. Тайланд "хэдэн захиалга, хэдэн бараа
--      хүргэлтийн төлбөргүй гарсан"-ыг найдвартай гаргахад.
--      BEFORE INSERT trigger — place_order-ыг ӨӨРЧЛӨХГҮЙ. Тооцоо нь
--      calc_order_totals-ынхтай ижил нөхцөл (идэвхтэй, хүргэлт 0,
--      хөнгөлөлтийн дараах барааны дүн ≥ босго). Алдаа гарвал зүгээр
--      алгасна — захиалгыг хэзээ ч зогсоохгүй.
--
--   2) 5 дахь захиалгын бэлэг — хэрэглэгчийн 5 дахь ТӨЛӨГДСӨН захиалгад
--      5,000₮-ийн эрхийн бичиг (gift_vouchers, kind='fifth_order',
--      тухайн хэрэглэгчид холбогдсон) автоматаар үүснэ. Эхний 50 хүн.
--      Тохиргоо site_settings('loyalty') — анхдагчаар УНТРААЛТТАЙ.
--      AFTER UPDATE OF payment_status trigger; алдаа гарвал төлбөрт
--      нөлөөлөхгүй (exception-ийг барина).
--
--   Ажилтны (staff) захиалга бэлэгт тооцогдохгүй.
--   Идемпотент.
-- ============================================================

-- ---------- 1) Үнэгүй хүргэлтийн тэмдэглэгээ ----------
alter table public.orders
  add column if not exists free_shipping boolean not null default false;

create or replace function public.orders_mark_free_shipping()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cfg jsonb;
begin
  begin
    select value into v_cfg from public.site_settings where key = 'commerce';
    if coalesce((v_cfg->>'free_shipping_enabled')::boolean, false)
       and coalesce(new.shipping, 0) = 0
       and coalesce(new.subtotal, 0) - coalesce(new.discount, 0)
           >= coalesce((v_cfg->>'free_shipping_min')::bigint, 50000)
    then
      new.free_shipping := true;
    end if;
  exception when others then
    -- Тэмдэглэгээ нь зөвхөн тайланд — захиалгыг зогсоож болохгүй
    null;
  end;
  return new;
end $$;

drop trigger if exists orders_mark_free_shipping on public.orders;
create trigger orders_mark_free_shipping
  before insert on public.orders
  for each row execute function public.orders_mark_free_shipping();

-- ---------- 2) Эрхийн бичгийн төрөл ----------
alter table public.gift_vouchers
  add column if not exists kind text not null default 'manual';
alter table public.gift_vouchers
  drop constraint if exists gift_vouchers_kind_check;
alter table public.gift_vouchers
  add constraint gift_vouchers_kind_check
  check (kind in ('manual', 'fifth_order', 'referral'));

-- ---------- 3) Урамшууллын бүртгэл ----------
create table if not exists public.loyalty_rewards (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('fifth_order', 'referral')),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  -- Шагнал үүсгэсэн (5 дахь) захиалга
  order_id   uuid not null references public.orders(id) on delete cascade,
  voucher_id uuid references public.gift_vouchers(id) on delete set null,
  amount     bigint not null check (amount > 0),
  created_at timestamptz not null default now()
);
-- Нэг хүнд 5 дахь захиалгын бэлэг нэг л удаа; нэг захиалгаас нэг л шагнал
create unique index if not exists loyalty_rewards_fifth_user_uq
  on public.loyalty_rewards (user_id) where kind = 'fifth_order';
create unique index if not exists loyalty_rewards_kind_order_uq
  on public.loyalty_rewards (kind, order_id);

alter table public.loyalty_rewards enable row level security;
drop policy if exists "Loyalty: self read"  on public.loyalty_rewards;
drop policy if exists "Loyalty: staff read" on public.loyalty_rewards;
create policy "Loyalty: self read" on public.loyalty_rewards
  for select using (user_id = auth.uid());
create policy "Loyalty: staff read" on public.loyalty_rewards
  for select using (public.is_staff());
-- Бичих нь зөвхөн security definer функцээр

-- ---------- 4) Тохиргоо (анхдагчаар унтраалттай) ----------
insert into public.site_settings (key, value)
values (
  'loyalty',
  jsonb_build_object(
    'fifth_order', jsonb_build_object(
      'enabled',         false,
      'amount',          5000,
      'limit',           50,
      -- Хөтөлбөрийн хугацаа (УБ): 2026-12-01 … 2027-05-31
      'starts_at',       '2026-12-01T00:00:00+08:00',
      'ends_at',         '2027-06-01T00:00:00+08:00',
      -- Эрх хүчинтэй хугацаа
      'voucher_ends_at', '2027-05-31T23:59:59+08:00'
    )
  )
)
on conflict (key) do nothing;

-- ---------- 5) 5 дахь захиалгын бэлэг олгох ----------
create or replace function public.issue_fifth_order_reward(p_order_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cfg     jsonb;
  v_o       record;
  v_nth     int;
  v_issued  int;
  v_amount  bigint;
  v_code    text;
  v_alpha   constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  v_voucher uuid;
  i         int;
begin
  select value->'fifth_order' into v_cfg from public.site_settings where key = 'loyalty';
  if v_cfg is null or not coalesce((v_cfg->>'enabled')::boolean, false) then
    return null;
  end if;

  select o.id, o.user_id, o.created_at, o.status, o.payment_status
    into v_o
    from public.orders o
   where o.id = p_order_id;
  if v_o.id is null or v_o.user_id is null
     or v_o.payment_status <> 'paid' or v_o.status = 'cancelled' then
    return null;
  end if;

  -- Хөтөлбөрийн хугацаанд үүссэн захиалга
  if v_o.created_at < (v_cfg->>'starts_at')::timestamptz
     or v_o.created_at >= (v_cfg->>'ends_at')::timestamptz then
    return null;
  end if;

  -- Ажилтан бэлэг авахгүй
  if exists (select 1 from public.staff s where s.id = v_o.user_id) then
    return null;
  end if;

  -- Энэ захиалга хэрэглэгчийн хэд дэх төлөгдсөн (цуцлагдаагүй) захиалга вэ
  select count(*) into v_nth
    from public.orders o
   where o.user_id = v_o.user_id
     and o.payment_status = 'paid'
     and o.status <> 'cancelled'
     and (o.created_at, o.id) <= (v_o.created_at, v_o.id);
  if v_nth <> 5 then
    return null;
  end if;

  -- 50-ын хязгаарыг зэрэг төлөлтөд зөв тоолохын тулд дараалуулна
  perform pg_advisory_xact_lock(hashtext('loyalty_fifth_order'));

  if exists (select 1 from public.loyalty_rewards r
              where r.kind = 'fifth_order' and r.user_id = v_o.user_id) then
    return null;
  end if;
  select count(*) into v_issued from public.loyalty_rewards r where r.kind = 'fifth_order';
  if v_issued >= coalesce((v_cfg->>'limit')::int, 50) then
    return null;
  end if;

  v_amount := coalesce((v_cfg->>'amount')::bigint, 5000);

  -- Код — андуурагдах тэмдэгтгүй 8 тэмдэгт (gift-voucher.ts-тэй ижил цагаан
  -- толгой). Хэрэглэгчид холбогдсон тул өөр хүн ашиглаж чадахгүй.
  loop
    v_code := '';
    for i in 1..8 loop
      v_code := v_code || substr(v_alpha, 1 + floor(random() * length(v_alpha))::int, 1);
    end loop;
    exit when not exists (select 1 from public.gift_vouchers g where g.code = v_code);
  end loop;

  insert into public.gift_vouchers (code, amount, ends_at, is_active, user_id, note, kind)
  values (v_code, v_amount, (v_cfg->>'voucher_ends_at')::timestamptz, true,
          v_o.user_id, '5 дахь захиалгын бэлэг', 'fifth_order')
  returning id into v_voucher;

  insert into public.loyalty_rewards (kind, user_id, order_id, voucher_id, amount)
  values ('fifth_order', v_o.user_id, v_o.id, v_voucher, v_amount);

  insert into public.order_events (order_id, event_type, description)
  values (v_o.id, 'loyalty_fifth_order',
          '5 дахь захиалгын бэлэг: ' || v_amount || '₮-ийн эрх (' || v_code || ')');

  return v_voucher;
end $$;

revoke all on function public.issue_fifth_order_reward(uuid) from public, anon, authenticated;

create or replace function public.orders_after_paid_loyalty()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.payment_status = 'paid'
     and old.payment_status is distinct from 'paid' then
    begin
      perform public.issue_fifth_order_reward(new.id);
    exception when others then
      -- Бэлэг олгох алдаа төлбөрийн баталгаажуулалтыг зогсоож болохгүй
      raise warning '[loyalty] fifth order reward failed for %: %', new.id, sqlerrm;
    end;
  end if;
  return new;
end $$;

drop trigger if exists orders_after_paid_loyalty on public.orders;
create trigger orders_after_paid_loyalty
  after update of payment_status on public.orders
  for each row execute function public.orders_after_paid_loyalty();

-- ---------- 6) Хэрэглэгчид харуулах ----------
-- Миний идэвхтэй эрхийн бичгүүд (үлдэгдэлтэй)
create or replace function public.my_vouchers()
returns table(code text, amount bigint, balance bigint, ends_at timestamptz,
              kind text, created_at timestamptz)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select g.code, g.amount, public.gift_voucher_balance(g.id), g.ends_at, g.kind, g.created_at
    from public.gift_vouchers g
   where auth.uid() is not null
     and g.user_id = auth.uid()
     and g.is_active
     and (g.ends_at is null or g.ends_at > now())
     and public.gift_voucher_balance(g.id) > 0
   order by g.created_at desc;
$$;
revoke all on function public.my_vouchers() from public, anon;
grant execute on function public.my_vouchers() to authenticated;

-- 5 дахь захиалга хүртэлх явц
create or replace function public.my_fifth_order_progress()
returns table(active boolean, paid_orders int, rewarded boolean, amount bigint)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_cfg  jsonb;
  v_uid  uuid := auth.uid();
  v_paid int := 0;
  v_rew  boolean := false;
  v_act  boolean := false;
begin
  if v_uid is null then
    return;
  end if;
  select value->'fifth_order' into v_cfg from public.site_settings where key = 'loyalty';

  select count(*) into v_paid
    from public.orders o
   where o.user_id = v_uid and o.payment_status = 'paid' and o.status <> 'cancelled';
  select exists (select 1 from public.loyalty_rewards r
                  where r.kind = 'fifth_order' and r.user_id = v_uid)
    into v_rew;

  v_act := v_cfg is not null
    and coalesce((v_cfg->>'enabled')::boolean, false)
    and now() >= (v_cfg->>'starts_at')::timestamptz
    and now() <  (v_cfg->>'ends_at')::timestamptz
    and not exists (select 1 from public.staff s where s.id = v_uid)
    and (select count(*) from public.loyalty_rewards r where r.kind = 'fifth_order')
        < coalesce((v_cfg->>'limit')::int, 50);

  return query select v_act, v_paid, v_rew, coalesce((v_cfg->>'amount')::bigint, 5000);
end $$;
revoke all on function public.my_fifth_order_progress() from public, anon;
grant execute on function public.my_fifth_order_progress() to authenticated;
