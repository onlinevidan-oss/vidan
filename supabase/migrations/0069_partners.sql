-- ============================================================
-- 0069_partners.sql
--   ХАРИЛЦАГЧ ДЭЛГҮҮР — хөтөлбөрийн 4.6, 4.1-Б (эзэн 2026-12-16:
--   "амархан л байх хэрэгтэй")
--
--   Нэвтрэх нь хүн бүрт НЭГ (утас + SMS код) — "дэлгүүр үү, хэрэглэгч
--   үү" гэж сонгуулахгүй. Дэлгүүр НЭГ УДАА бүртгүүлнэ (/hariltsagch/burtgel)
--   эсвэл ажилтан утасны дугаараар нь бүртгэнэ; ажилтан батална. Түүнээс
--   хойш тэр хэрэглэгчийн захиалга админд "🏪 Дэлгүүрийн нэр" тэмдэгтэй
--   харагдаж, сар бүрийн шат (амталгаа, бэлэг) тоологдоно.
--
--   Үнэ, хүргэлт, захиалгын тооцоо ӨӨРЧЛӨГДӨХГҮЙ (place_order хөндөхгүй) —
--   маршрутын өдрийн үнэгүй хүргэлтийг ажилтан тохиролцоно.
--
--   partners        — дэлгүүр (хэрэглэгч тус бүрд нэг)
--   partner_rewards — сар бүрийн амталгаа/бэлэг олгосон тэмдэглэл
--   apply_partner() — хэрэглэгч өөрөө хүсэлт илгээх / мэдээллээ засах
-- ============================================================

create table if not exists public.partners (
  user_id      uuid primary key references public.profiles(id) on delete cascade,
  shop_name    text not null check (length(btrim(shop_name)) between 2 and 80),
  address      text not null check (length(btrim(address)) between 5 and 300),
  -- Байгууллагын ТТД / регистр — 7 орон (checkout-ийн B2B баримттай ижил)
  tin          text check (tin is null or tin ~ '^[0-9]{7}$'),
  contact_name text check (contact_name is null or length(contact_name) <= 80),
  status       text not null default 'pending'
                 check (status in ('pending', 'approved', 'rejected')),
  -- Ажилтны тэмдэглэл: маршрут, түгээлтийн өдөр г.м.
  note         text check (note is null or length(note) <= 500),
  source       text not null default 'self' check (source in ('self', 'staff')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  reviewed_at  timestamptz,
  reviewed_by  uuid references public.staff(id) on delete set null
);
create index if not exists partners_status_idx on public.partners (status, created_at desc);

alter table public.partners enable row level security;

drop policy if exists "Partners: self read" on public.partners;
create policy "Partners: self read" on public.partners
  for select using (user_id = auth.uid());

drop policy if exists "Partners: staff read" on public.partners;
create policy "Partners: staff read" on public.partners
  for select using (public.is_staff());

drop policy if exists "Partners: staff update" on public.partners;
create policy "Partners: staff update" on public.partners
  for update using (public.is_staff()) with check (public.is_staff());
-- INSERT: хэрэглэгч apply_partner()-ээр, ажилтан admin client-ээр (requireStaff-ийн дараа)

create table if not exists public.partner_rewards (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references public.partners(user_id) on delete cascade,
  -- УБ сар "2027-01"
  month     text not null check (month ~ '^[0-9]{4}-[0-9]{2}$'),
  step      int  not null check (step between 1 and 60),
  reward    text not null check (length(reward) <= 200),
  given_at  timestamptz not null default now(),
  given_by  uuid references public.staff(id) on delete set null,
  unique (user_id, month)
);

alter table public.partner_rewards enable row level security;

drop policy if exists "Partner rewards: self read" on public.partner_rewards;
create policy "Partner rewards: self read" on public.partner_rewards
  for select using (user_id = auth.uid());

drop policy if exists "Partner rewards: staff all" on public.partner_rewards;
create policy "Partner rewards: staff all" on public.partner_rewards
  for all using (public.is_staff()) with check (public.is_staff());

-- ---------- Хэрэглэгч өөрөө хүсэлт илгээх / засах ----------
-- Батлагдсан бол зөвхөн мэдээлэл шинэчлэгдэнэ (төлөв хэвээр).
-- Хүлээгдэж буй / татгалзсан бол дахин "pending" болно.
create or replace function public.apply_partner(
  p_shop_name    text,
  p_address      text,
  p_tin          text,
  p_contact_name text
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid    uuid := auth.uid();
  v_name   text := btrim(coalesce(p_shop_name, ''));
  v_addr   text := btrim(coalesce(p_address, ''));
  v_tin    text := nullif(regexp_replace(coalesce(p_tin, ''), '\D', '', 'g'), '');
  v_cname  text := nullif(btrim(coalesce(p_contact_name, '')), '');
  v_status text;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if length(v_name) < 2 or length(v_name) > 80 then
    raise exception 'bad_shop_name';
  end if;
  if length(v_addr) < 5 or length(v_addr) > 300 then
    raise exception 'bad_address';
  end if;
  if v_tin is not null and v_tin !~ '^[0-9]{7}$' then
    raise exception 'bad_tin';
  end if;
  if v_cname is not null and length(v_cname) > 80 then
    raise exception 'bad_contact_name';
  end if;

  insert into public.partners (user_id, shop_name, address, tin, contact_name, status, source)
  values (v_uid, v_name, v_addr, v_tin, v_cname, 'pending', 'self')
  on conflict (user_id) do update
     set shop_name    = excluded.shop_name,
         address      = excluded.address,
         tin          = excluded.tin,
         contact_name = excluded.contact_name,
         status       = case when partners.status = 'approved' then 'approved' else 'pending' end,
         reviewed_at  = case when partners.status = 'approved' then partners.reviewed_at else null end,
         reviewed_by  = case when partners.status = 'approved' then partners.reviewed_by else null end,
         updated_at   = now()
  returning status into v_status;
  return v_status;
end $$;

revoke all on function public.apply_partner(text, text, text, text) from public, anon;
grant execute on function public.apply_partner(text, text, text, text) to authenticated;
