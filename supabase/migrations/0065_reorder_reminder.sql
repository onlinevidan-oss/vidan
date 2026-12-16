-- ============================================================
-- 0065_reorder_reminder.sql
--   "ДАХИН ЗАХИАЛАХ" САНУУЛГА SMS — хөтөлбөрийн 4.2-5
--
--   Сүүлийн захиалга төлөгдсөнөөс 25 хоногийн дараа нэг удаа SMS.
--   Хэнд явахыг /api/cron/reorder-reminder шийднэ (lib/sms/reorder.ts).
--   Анхдагчаар УНТРААЛТТАЙ (sms_settings.reorder_enabled) — эзэн
--   текстээ батлаад Тохиргоо → SMS-ээс асаана. Энэ migration тохиргоог
--   ХӨНДӨХГҮЙ.
--
--   0037-той ижил арга: pg_cron → pg_net → сайтын зам. Нууц түлхүүр,
--   сайтын хаяг private.cron_secrets-д аль хэдийн бий.
-- ============================================================

-- Нэг захиалгад нэг л сануулга — зэрэг ажилласан ч DB түвшинд таслана
create unique index if not exists order_events_sms_reorder_once_idx
  on public.order_events (order_id, event_type)
  where event_type = 'sms_reorder';

create or replace function private.send_reorder_reminders()
returns bigint
language plpgsql
security definer
set search_path = private, public, pg_temp
as $$
declare
  v_secret text;
  v_url    text;
  v_req    bigint;
begin
  select value into v_secret from private.cron_secrets where key = 'cron_secret';
  select value into v_url    from private.cron_secrets where key = 'site_url';
  if v_secret is null or v_url is null then
    return null;
  end if;
  select net.http_get(
    url     := v_url || '/api/cron/reorder-reminder',
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret),
    timeout_milliseconds := 30000
  ) into v_req;
  return v_req;
end $$;

revoke all on function private.send_reorder_reminders() from public, anon, authenticated;

-- Өдөр бүр УБ 11:00 (UTC 03:00)
select cron.unschedule('reorder-reminder')
where exists (select 1 from cron.job where jobname = 'reorder-reminder');

select cron.schedule(
  'reorder-reminder',
  '0 3 * * *',
  $$select private.send_reorder_reminders()$$
);
