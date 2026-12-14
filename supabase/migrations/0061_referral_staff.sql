-- 0061: Найзаа урих — эзнээс бусад ажилтанд урих эрх
--
-- Эзний хүсэлт (2026-12-14): "94070800-с бусад админд эрх олго".
-- 0059-д бүх ажилтан урих хөтөлбөрөөс хасагддаг байв. Одоо:
--   * Урьдаг тал: ажилтан урих код авч, найз нь анх захиалахад бэлэг
--     авна. Зөвхөн loyalty.referral.excluded_user_ids-д байгаа хүн (эзэн)
--     хасагдана.
--   * Уригддаг тал: ажилтан "шинэ хэрэглэгч" биш — хэвээр хасагдана
--     (claim_referral өөрчлөгдөөгүй; issue_referral_reward захиалагчийг
--     шалгасаар). Ажилтан хоорондоо урилцаж бэлэг авахгүй.
-- Утасны дугаарыг тохиргоонд хадгалахгүй (site_settings нийтэд
-- уншигддаг) — хэрэглэгчийн ID-аар.

-- ---------- 1) Хасагдах хүн: 94070800 дугаартай ажилтан (эзэн) ----------
update public.site_settings s
   set value = jsonb_set(
         s.value, '{referral,excluded_user_ids}',
         coalesce((select jsonb_agg(p.id::text order by p.id)
                     from public.profiles p
                     join public.staff st on st.id = p.id
                    where right(regexp_replace(coalesce(p.phone, ''), '\D', '', 'g'), 8) = '94070800'),
                  '[]'::jsonb),
         true)
 where s.key = 'loyalty' and s.value ? 'referral';

-- ---------- 2) Хасагдсан эсэх ----------
create or replace function public.referral_excluded(p_uid uuid, p_cfg jsonb)
returns boolean
language sql
stable
set search_path = public, pg_temp
as $$
  select p_uid is not null
     and jsonb_typeof(p_cfg->'excluded_user_ids') = 'array'
     and (p_cfg->'excluded_user_ids') ? p_uid::text;
$$;
revoke all on function public.referral_excluded(uuid, jsonb) from public, anon, authenticated;

-- ---------- 3) Миний урилгын холбоос — ажилтанд ч гарна, эзэнд үгүй ----------
CREATE OR REPLACE FUNCTION public.my_referral()
 RETURNS TABLE(code text, active boolean, amount bigint, invited integer, rewarded integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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

  -- Хөтөлбөр хаалттай, хасагдсан хүн (эзэн, 0061), эсвэл шагнал дууссан бол харуулахгүй
  if not public.referral_program_open(v_cfg)
     or public.referral_excluded(v_uid, v_cfg)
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
end $function$;

-- ---------- 4) Шагнал — урьсан ажилтанд ч олгоно, эзэнд үгүй ----------
CREATE OR REPLACE FUNCTION public.issue_referral_reward(p_order_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
  -- Уригдсан нь ажилтан (шинэ хэрэглэгч биш), эсвэл урьсан нь хасагдсан
  -- (эзэн) бол олгохгүй. Бусад ажилтан урьж бэлэг авна (0061).
  if exists (select 1 from public.staff s where s.id = v_o.user_id)
     or public.referral_excluded(v_r.referrer_id, v_cfg) then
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
end $function$;
