-- ============================================================
-- 0067_sms_broadcast_audience.sql
--   МАСС SMS-ИЙН ХҮРЭЭ — хөтөлбөрийн 4.3
--   ("Өмнө нь захиалсан хэрэглэгч, баримт бүртгүүлсэн хэрэглэгчдэд
--    сар бүр SMS мэдэгдэл илгээх")
--
--   all        — бүртгэлтэй бүх хэрэглэгч (одоогийн зан төлөв, анхдагч)
--   all_raffle — бүртгэлтэй + азтан шалгаруулалтад баримт бүртгүүлсэн
--   raffle     — зөвхөн баримт бүртгүүлсэн дугаар
--
--   Хуучин мөрүүд 'all' болно — илгээлт өмнөхтэйгөө яг адил.
--   RLS, cron, бусад багана ХӨНДӨХГҮЙ.
-- ============================================================

alter table public.sms_broadcasts
  add column if not exists audience text not null default 'all';

alter table public.sms_broadcasts
  drop constraint if exists sms_broadcasts_audience_check;
alter table public.sms_broadcasts
  add constraint sms_broadcasts_audience_check
  check (audience in ('all', 'all_raffle', 'raffle'));
