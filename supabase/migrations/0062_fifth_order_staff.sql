-- 0062: 5 дахь захиалгын бэлэг — эзнээс бусад ажилтанд
--
-- Эзний хүсэлт (2026-12-14): "5дх захиалгад бэлэгтэй гэдгийг бас админд өг"
-- (0061-ийн урих эрхтэй адил — 94070800 хасагдана).
-- 0058-д бүх ажилтан хасагддаг байв. Одоо зөвхөн
-- loyalty.fifth_order.excluded_user_ids-д байгаа хүн (эзэн) хасагдана.
-- Шалгах функц нь 0061-ийн public.referral_excluded(uid, cfg) — нэрнээс үл
-- хамааран аль ч хөтөлбөрийн тохиргоонд (cfg) ажилладаг.

-- ---------- 1) Хасагдах хүн: 94070800 дугаартай ажилтан (эзэн) ----------
update public.site_settings s
   set value = jsonb_set(
         s.value, '{fifth_order,excluded_user_ids}',
         coalesce((select jsonb_agg(p.id::text order by p.id)
                     from public.profiles p
                     join public.staff st on st.id = p.id
                    where right(regexp_replace(coalesce(p.phone, ''), '\D', '', 'g'), 8) = '94070800'),
                  '[]'::jsonb),
         true)
 where s.key = 'loyalty' and s.value ? 'fifth_order';

-- ---------- 2) Миний явц — ажилтанд ч гарна, эзэнд үгүй ----------
CREATE OR REPLACE FUNCTION public.my_fifth_order_progress()
 RETURNS TABLE(active boolean, paid_orders integer, rewarded boolean, amount bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
    and not public.referral_excluded(v_uid, v_cfg)
    and (select count(*) from public.loyalty_rewards r where r.kind = 'fifth_order')
        < coalesce((v_cfg->>'limit')::int, 50);

  return query select v_act, v_paid, v_rew, coalesce((v_cfg->>'amount')::bigint, 5000);
end $function$;

-- ---------- 3) Бэлэг олгох — ажилтанд ч, эзэнд үгүй ----------
CREATE OR REPLACE FUNCTION public.issue_fifth_order_reward(p_order_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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

  -- Хасагдсан хүн (эзэн) бэлэг авахгүй; бусад ажилтан авна (0062)
  if public.referral_excluded(v_o.user_id, v_cfg) then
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
end $function$;
