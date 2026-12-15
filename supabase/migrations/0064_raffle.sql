-- ============================================================
-- 0064_raffle.sql
--   БАРИМТААР АЗТАН ШАЛГАРУУЛАХ (хөтөлбөр 4.2-4, 4.5; эзэн 2026-12-15)
--
--   · VIDAN бүтээгдэхүүнийг аль ч сувгаар (жижиг дэлгүүр, сүлжээ,
--     vidan.mn) авсан хүн /sugalaa-д баримтын зураг, утсаа (ДДТД байвал)
--     бүртгэнэ — 1 баримт = 1 эрх. ДДТД ба зураг давхардахгүй.
--     Автоматаар и-баримтад бүртгэгдсэн баримтад ДДТД хэвлэгддэггүй
--     (эзэн 12-15) — ийм үед зургаар л бүртгэж, азтны эх баримтыг шалгана.
--   · vidan.mn-ийн төлөгдсөн захиалга (ажилтных биш) АВТОМАТААР 2 эрх.
--   · Шинэ жил: бүртгэл 12.06–12.28, тодруулах 12.30, 10 азтан —
--     Шинэ жилийн багц. Цагаан сар: 01.01–01.25, 01.28, 10 азтан.
--   · Азтныг админд жингээр санамсаргүй сонгоно; баримтыг шалгаад
--     баталгаажуулна эсвэл хүчингүй болгож дахин тодруулна.
--
--   Бүртгэл зөвхөн серверээр (service role) — нийтэд унших/бичих эрхгүй.
--   Баримтын зураг ХААЛТТАЙ bucket-д (raffle), админд түр холбоосоор.
-- ============================================================

-- ---------- 1) Шалгаруулалт ----------
create table if not exists public.raffle_rounds (
  id         text primary key,
  name       text not null,
  starts_at  timestamptz not null,   -- бүртгэл эхлэх
  ends_at    timestamptz not null,   -- бүртгэл хаагдах (энэ мөчөөс)
  draw_at    timestamptz not null,   -- тодруулах өдөр
  winners    int not null check (winners > 0),
  prize      text not null,
  created_at timestamptz not null default now(),
  check (starts_at < ends_at and ends_at <= draw_at)
);
alter table public.raffle_rounds enable row level security;
drop policy if exists "Raffle rounds: public read" on public.raffle_rounds;
create policy "Raffle rounds: public read" on public.raffle_rounds
  for select using (true);

insert into public.raffle_rounds (id, name, starts_at, ends_at, draw_at, winners, prize) values
  ('shine-jil-2027', 'Шинэ жилийн азтан шалгаруулалт',
   '2026-12-06 00:00+08', '2026-12-29 00:00+08', '2026-12-30 00:00+08', 10,
   'Шинэ жилийн багц'),
  ('tsagaan-sar-2027', 'Цагаан сарын азтан шалгаруулалт',
   '2027-01-01 00:00+08', '2027-01-26 00:00+08', '2027-01-28 00:00+08', 10,
   'Таваг боов, Цагаан сарын багц (50 зочин)')
on conflict (id) do nothing;

-- ---------- 2) Бүртгэсэн баримт ----------
create table if not exists public.raffle_receipts (
  id           uuid primary key default gen_random_uuid(),
  round_id     text not null references public.raffle_rounds(id),
  phone        text not null check (phone ~ '^[6-9][0-9]{7}$'),
  ddtd         text check (ddtd ~ '^[0-9]{33}$'),   -- байхгүй байж болно
  image_path   text not null,
  image_sha256 text not null,
  status       text not null default 'pending'
               check (status in ('pending', 'approved', 'rejected')),
  note         text,
  user_id      uuid references public.profiles(id) on delete set null,
  ip_hash      text,
  reviewed_by  uuid references public.staff(id) on delete set null,
  reviewed_at  timestamptz,
  created_at   timestamptz not null default now(),
  -- Нэг баримт нэг л удаа (бүх шалгаруулалтад); ДДТД-гүй (null) олон байж болно
  constraint raffle_receipts_ddtd_key unique (ddtd),
  constraint raffle_receipts_image_key unique (image_sha256)
);
create index if not exists raffle_receipts_round_idx
  on public.raffle_receipts (round_id, created_at desc);
create index if not exists raffle_receipts_phone_idx
  on public.raffle_receipts (phone);
create index if not exists raffle_receipts_ip_idx
  on public.raffle_receipts (ip_hash, created_at);

alter table public.raffle_receipts enable row level security;
drop policy if exists "Raffle receipts: staff read" on public.raffle_receipts;
create policy "Raffle receipts: staff read" on public.raffle_receipts
  for select using (public.is_staff());
drop policy if exists "Raffle receipts: staff update" on public.raffle_receipts;
create policy "Raffle receipts: staff update" on public.raffle_receipts
  for update using (public.is_staff()) with check (public.is_staff());

-- ---------- 3) Азтан ----------
create table if not exists public.raffle_winners (
  id         uuid primary key default gen_random_uuid(),
  round_id   text not null references public.raffle_rounds(id),
  phone      text not null,
  tickets    int not null,
  place      int not null,
  status     text not null default 'pending'
             check (status in ('pending', 'confirmed', 'void')),
  note       text,
  drawn_by   uuid references public.staff(id) on delete set null,
  drawn_at   timestamptz not null default now(),
  decided_at timestamptz,
  -- Нэг дугаар нэг шалгаруулалтад нэг л удаа (хүчингүй болсон ч дахин сонгогдохгүй)
  constraint raffle_winners_phone_key unique (round_id, phone),
  constraint raffle_winners_place_key unique (round_id, place)
);
alter table public.raffle_winners enable row level security;
drop policy if exists "Raffle winners: staff read" on public.raffle_winners;
create policy "Raffle winners: staff read" on public.raffle_winners
  for select using (public.is_staff());

-- ---------- 4) Эрх тоолох ----------
-- Утасны дугаарыг 8 оронтой болгоно (+976, зай, зураасыг хасна)
create or replace function public.raffle_phone(p text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select case
    when d ~ '^976[6-9][0-9]{7}$' then substr(d, 4)
    when d ~ '^[6-9][0-9]{7}$' then d
  end
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) x;
$$;

-- Дугаар бүрийн баримт (татгалзсанаас бусад) ба vidan.mn-ийн захиалга
create or replace function public.raffle_tickets(p_round text)
returns table (phone text, receipts int, orders int)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with r as (select * from public.raffle_rounds where id = p_round),
  rec as (
    select rr.phone, count(*)::int as n
      from public.raffle_receipts rr
     where rr.round_id = p_round and rr.status <> 'rejected'
     group by rr.phone
  ),
  ord as (
    select public.raffle_phone(coalesce(o.contact_phone, pr.phone)) as phone, count(*)::int as n
      from public.orders o
      cross join r
      left join public.profiles pr on pr.id = o.user_id
     where o.payment_status = 'paid'
       and o.status <> 'cancelled'
       and o.created_at >= r.starts_at and o.created_at < r.ends_at
       -- Ажилтны (туршилтын, дотоод) захиалга орохгүй
       and not exists (select 1 from public.staff s where s.id = o.user_id)
     group by 1
  )
  select coalesce(rec.phone, ord.phone), coalesce(rec.n, 0), coalesce(ord.n, 0)
    from rec full join ord on ord.phone = rec.phone
   where coalesce(rec.phone, ord.phone) is not null;
$$;

revoke all on function public.raffle_tickets(text) from public, anon, authenticated;
grant execute on function public.raffle_tickets(text) to service_role;

-- ---------- 5) Баримтын зураг — хаалттай bucket ----------
-- Бодлого (policy) нэмэхгүй: зөвхөн service role бичиж, түр холбоос үүсгэнэ.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('raffle', 'raffle', false, 4194304, array['image/jpeg'])
on conflict (id) do nothing;
