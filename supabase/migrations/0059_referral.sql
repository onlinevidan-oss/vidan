-- ============================================================
-- 0059_referral.sql
--   "VIDAN.MN онлайн борлуулалтыг нэмэх 6 сарын хөтөлбөр" — Найзаа урих
--
--   Хэрэглэгч бүр өөрийн урилгын холбоостой: vidan.mn/r/<КОД>.
--     1) Найз нь холбоосыг нээж нэвтэрмэгц claim_referral() "хэн урьсан"-ыг
--        бүртгэнэ (referrals). Зөвхөн ШИНЭ хэрэглэгч (төлөгдсөн захиалгагүй)
--        уригдана; өөрийгөө урихгүй; нэг хүнийг нэг л хүн урина.
--     2) Уригдсан найз урилгаас ХОЙШ үүсгэсэн захиалгаа анх төлөхөд урьсан
--        хүнд 5,000₮-ийн эрхийн бичиг (gift_vouchers, kind='referral',
--        урьсан хүнд холбогдсон) автоматаар үүснэ. Нэг урилгаас нэг л удаа.
--        Нийт эхний 50 шагнал.
--
--   0058-ын orders_after_paid_loyalty trigger-ийг өргөтгөнө — place_order-ыг
--   ӨӨРЧЛӨХГҮЙ. Шагнал олгох алдаа төлбөрийн баталгаажуулалтыг хэзээ ч
--   зогсоохгүй (exception-ийг барина).
--   Тохиргоо site_settings('loyalty').referral — анхдагчаар УНТРААЛТТАЙ.
--   Ажилтан урих/уригдахгүй. Идемпотент. 0058-аас хамаарна.
-- ============================================================

-- ---------- 1) Урилгын код ----------
create table if not exists public.referral_codes (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  code       text not null unique,
  created_at timestamptz not null default now()
);
alter table public.referral_codes enable row level security;
drop policy if exists "Referral codes: self read"  on public.referral_codes;
drop policy if exists "Referral codes: staff read" on public.referral_codes;
create policy "Referral codes: self read" on public.referral_codes
  for select using (user_id = auth.uid());
create policy "Referral codes: staff read" on public.referral_codes
  for select using (public.is_staff());

-- ---------- 2) Хэн хэнийг урьсан ----------
create table if not exists public.referrals (
  -- Нэг хүнийг нэг л хүн урина
  referred_id     uuid primary key references public.profiles(id) on delete cascade,
  referrer_id     uuid not null references public.profiles(id) on delete cascade,
  created_at      timestamptz not null default now(),
  rewarded_at     timestamptz,
  reward_order_id uuid references public.orders(id) on delete set null,
  voucher_id      uuid references public.gift_vouchers(id) on delete set null,
  constraint referrals_not_self check (referred_id <> referrer_id)
);
create index if not exists referrals_referrer_idx on public.referrals (referrer_id);

alter table public.referrals enable row level security;
drop policy if exists "Referrals: staff read" on public.referrals;
create policy "Referrals: staff read" on public.referrals
  for select using (public.is_staff());
-- Бичих, хэрэглэгчид харуулах нь зөвхөн security definer функцээр

-- ---------- 3) Тохиргоо (анхдагчаар унтраалттай) ----------
insert into public.site_settings (key, value)
values ('loyalty', '{}'::jsonb)
on conflict (key) do nothing;

update public.site_settings
   set value = value || jsonb_build_object(
         'referral', jsonb_build_object(
           'enabled',         false,
           'amount',          5000,
           'limit',           50,
           -- Хөтөлбөрийн хугацаа (УБ): 2026-12-01 … 2027-05-31
           'starts_at',       '2026-12-01T00:00:00+08:00',
           'ends_at',         '2027-06-01T00:00:00+08:00',
           -- Эрх хүчинтэй хугацаа
           'voucher_ends_at', '2027-05-31T23:59:59+08:00'
         )
       ),
       updated_at = now()
 where key = 'loyalty'
   and not (value ? 'referral');

-- ---------- 4) Туслах: андуурагдах тэмдэгтгүй санамсаргүй код ----------
-- gift-voucher.ts-тэй ижил цагаан толгой (0, 1, I, L, O байхгүй)
create or replace function public.loyalty_random_code(p_len int)
returns text
language plpgsql
volatile
set search_path = public, pg_temp
as $$
declare
  v_alpha constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  v_code  text := '';
  i       int;
begin
  for i in 1..p_len loop
    v_code := v_code || substr(v_alpha, 1 + floor(random() * length(v_alpha))::int, 1);
  end loop;
  return v_code;
end $$;
revoke all on function public.loyalty_random_code(int) from public, anon, authenticated;

-- Хөтөлбөр одоо идэвхтэй эсэх (тохиргоо + хугацаа)
create or replace function public.referral_program_open(p_cfg jsonb)
returns boolean
language sql
stable
set search_path = public, pg_temp
as $$
  select p_cfg is not null
     and coalesce((p_cfg->>'enabled')::boolean, false)
     and now() >= coalesce((p_cfg->>'starts_at')::timestamptz, '-infinity'::timestamptz)
     and now() <  coalesce((p_cfg->>'ends_at')::timestamptz, 'infinity'::timestamptz);
$$;
revoke all on function public.referral_program_open(jsonb) from public, anon, authenticated;

-- ---------- 5) Миний урилгын холбоос (байхгүй бол үүсгэнэ) ----------
create or replace function public.my_referral()
returns table(code text, active boolean, amount bigint, invited int, rewarded int)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid    uuid := auth.uid();
  v_cfg    jsonb;
  v_amount bigint;
  v_code   text;
begin
  if v_uid is null then
    return;
  end if;
  select value->'referral' into v_cfg from public.site_settings where key = 'loyalty';
  v_amount := coalesce((v_cfg->>'amount')::bigint, 5000);

  -- Хөтөлбөр хаалттай, ажилтан, эсвэл шагнал дууссан бол харуулахгүй
  if not public.referral_program_open(v_cfg)
     or exists (select 1 from public.staff s where s.id = v_uid)
     or (select count(*) from public.loyalty_rewards r where r.kind = 'referral')
        >= coalesce((v_cfg->>'limit')::int, 50)
  then
    return query select null::text, false, v_amount, 0, 0;
    return;
  end if;

  select rc.code into v_code from public.referral_codes rc where rc.user_id = v_uid;
  while v_code is null loop
    begin
      v_code := public.loyalty_random_code(6);
      insert into public.referral_codes (user_id, code) values (v_uid, v_code);
    exception when unique_violation then
      -- Код давхцсан, эсвэл зэрэг дуудалтаар аль хэдийн үүссэн
      v_code := null;
      select rc.code into v_code from public.referral_codes rc where rc.user_id = v_uid;
    end;
  end loop;

  return query
    select v_code, true, v_amount,
           (select count(*)::int from public.referrals f where f.referrer_id = v_uid),
           (select count(*)::int from public.referrals f
             where f.referrer_id = v_uid and f.rewarded_at is not null);
end $$;
revoke all on function public.my_referral() from public, anon;
grant execute on function public.my_referral() to authenticated;

-- ---------- 6) Урилгыг бүртгэх — /r/<код> хуудас ----------
--   not_found | inactive | auth | self | already | not_new | claimed
create or replace function public.claim_referral(p_code text)
returns table(status text, amount bigint)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid      uuid := auth.uid();
  v_cfg      jsonb;
  v_amount   bigint;
  v_referrer uuid;
  v_existing uuid;
begin
  select value->'referral' into v_cfg from public.site_settings where key = 'loyalty';
  v_amount := coalesce((v_cfg->>'amount')::bigint, 5000);

  select rc.user_id into v_referrer
    from public.referral_codes rc
   where rc.code = upper(btrim(coalesce(p_code, '')));
  if v_referrer is null then
    return query select 'not_found'::text, v_amount; return;
  end if;
  if not public.referral_program_open(v_cfg) then
    return query select 'inactive'::text, v_amount; return;
  end if;
  if v_uid is null then
    return query select 'auth'::text, v_amount; return;
  end if;
  if v_uid = v_referrer then
    return query select 'self'::text, v_amount; return;
  end if;

  select f.referrer_id into v_existing from public.referrals f where f.referred_id = v_uid;
  if v_existing is not null then
    return query select (case when v_existing = v_referrer then 'claimed' else 'already' end)::text,
                        v_amount;
    return;
  end if;

  -- Зөвхөн шинэ хэрэглэгч: ажилтан биш, өмнө нь төлбөр төлсөн захиалгагүй
  if exists (select 1 from public.staff s where s.id = v_uid)
     or exists (select 1 from public.orders o
                 where o.user_id = v_uid and o.payment_status = 'paid') then
    return query select 'not_new'::text, v_amount; return;
  end if;

  insert into public.referrals (referred_id, referrer_id)
  values (v_uid, v_referrer)
  on conflict (referred_id) do nothing;

  select f.referrer_id into v_existing from public.referrals f where f.referred_id = v_uid;
  return query select (case when v_existing = v_referrer then 'claimed' else 'already' end)::text,
                      v_amount;
end $$;
revoke all on function public.claim_referral(text) from public;
grant execute on function public.claim_referral(text) to anon, authenticated;

-- ---------- 7) Шагнал олгох — уригдсан найзын анхны төлбөр ----------
create or replace function public.issue_referral_reward(p_order_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cfg     jsonb;
  v_o       record;
  v_r       record;
  v_issued  int;
  v_amount  bigint;
  v_code    text;
  v_voucher uuid;
begin
  select value->'referral' into v_cfg from public.site_settings where key = 'loyalty';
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
  if v_o.created_at < (v_cfg->>'starts_at')::timestamptz
     or v_o.created_at >= (v_cfg->>'ends_at')::timestamptz then
    return null;
  end if;

  -- Шагналыг дараалуулна: 50-ын хязгаар, нэг урилгаас нэг л удаа
  perform pg_advisory_xact_lock(hashtext('loyalty_referral'));

  select * into v_r from public.referrals f where f.referred_id = v_o.user_id;
  if v_r.referred_id is null or v_r.rewarded_at is not null then
    return null;
  end if;
  -- Урилга захиалгаас ӨМНӨ бүртгэгдсэн байх ёстой
  if v_r.created_at > v_o.created_at then
    return null;
  end if;
  if exists (select 1 from public.staff s where s.id in (v_r.referrer_id, v_o.user_id)) then
    return null;
  end if;

  select count(*) into v_issued from public.loyalty_rewards r where r.kind = 'referral';
  if v_issued >= coalesce((v_cfg->>'limit')::int, 50) then
    return null;
  end if;

  v_amount := coalesce((v_cfg->>'amount')::bigint, 5000);
  loop
    v_code := public.loyalty_random_code(8);
    exit when not exists (select 1 from public.gift_vouchers g where g.code = v_code);
  end loop;

  insert into public.gift_vouchers (code, amount, ends_at, is_active, user_id, note, kind)
  values (v_code, v_amount, (v_cfg->>'voucher_ends_at')::timestamptz, true,
          v_r.referrer_id, 'Найз урьсны бэлэг', 'referral')
  returning id into v_voucher;

  insert into public.loyalty_rewards (kind, user_id, order_id, voucher_id, amount)
  values ('referral', v_r.referrer_id, v_o.id, v_voucher, v_amount);

  update public.referrals
     set rewarded_at = now(), reward_order_id = v_o.id, voucher_id = v_voucher
   where referred_id = v_o.user_id;

  insert into public.order_events (order_id, event_type, description)
  values (v_o.id, 'loyalty_referral',
          'Найз урьсны бэлэг: урьсан хүнд ' || v_amount || '₮-ийн эрх (' || v_code || ')');

  return v_voucher;
end $$;
revoke all on function public.issue_referral_reward(uuid) from public, anon, authenticated;

-- ---------- 8) Төлөгдсөн үеийн trigger — 5 дахь захиалга + урилга ----------
-- 0058-ынхыг орлоно; тус бүр өөрийн exception блоктой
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
      raise warning '[loyalty] fifth order reward failed for %: %', new.id, sqlerrm;
    end;
    begin
      perform public.issue_referral_reward(new.id);
    exception when others then
      raise warning '[loyalty] referral reward failed for %: %', new.id, sqlerrm;
    end;
  end if;
  return new;
end $$;
-- Trigger өөрөө 0058-д үүссэн (orders_after_paid_loyalty) — функц л солигдоно
