-- ============================================================
-- 0066_referral_code_for.sql
--   ЗАХИАЛГАД ХАВЧУУЛАХ ХУУДАС — хөтөлбөрийн 4.3
--   ("Захиалга бүрт «Найзаа урих» код ... бүхий хуудас")
--
--   my_referral() нь зөвхөн нэвтэрсэн хэрэглэгч ӨӨРТӨӨ код үүсгэдэг.
--   Ажилтан захиалга савлахдаа хэрэглэгчийн кодыг хуудсанд хэвлэх тул
--   ижил дүрмээр (хөтөлбөр нээлттэй, хасагдаагүй, хязгаар дүүрээгүй)
--   тухайн хэрэглэгчийн кодыг авах / үүсгэх функц.
--
--   Зөвхөн service_role (админы хэвлэх хуудас requireStaff-ийн дараа
--   admin client-ээр дуудна). Хэрэглэгч, anon дуудах боломжгүй —
--   эс бөгөөс хэн ч бусдын кодыг uid-аар нь олж чадна.
--   Хүснэгт, хуучин функц ХӨНДӨХГҮЙ.
-- ============================================================

create or replace function public.referral_code_for(p_uid uuid)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cfg  jsonb;
  v_code text;
begin
  if p_uid is null or not exists (select 1 from public.profiles p where p.id = p_uid) then
    return null;
  end if;
  select value->'referral' into v_cfg from public.site_settings where key = 'loyalty';

  -- my_referral()-тэй ижил нөхцөл (0061)
  if not public.referral_program_open(v_cfg)
     or public.referral_excluded(p_uid, v_cfg)
     or (select count(*) from public.loyalty_rewards r where r.kind = 'referral')
        >= coalesce((v_cfg->>'limit')::int, 50)
  then
    return null;
  end if;

  select rc.code into v_code from public.referral_codes rc where rc.user_id = p_uid;
  while v_code is null loop
    begin
      v_code := public.loyalty_random_code(6);
      insert into public.referral_codes (user_id, code) values (p_uid, v_code);
    exception when unique_violation then
      v_code := null;
      select rc.code into v_code from public.referral_codes rc where rc.user_id = p_uid;
    end;
  end loop;
  return v_code;
end $$;

revoke all on function public.referral_code_for(uuid) from public, anon, authenticated;
grant execute on function public.referral_code_for(uuid) to service_role;
