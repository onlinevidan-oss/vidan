-- ============================================================
-- 0068_program_bundles.sql
--   ХӨТӨЛБӨРИЙН ҮЛДСЭН БАГЦУУД — "VIDAN.MN онлайн борлуулалтыг нэмэх
--   6 сарын хөтөлбөр" 4.1, 4.4, 5-р хүснэгт. 0063-ын багцын механизмаар
--   (шинэ схем, функц БАЙХГҮЙ — зөвхөн өгөгдөл ба цагийн ажил).
--
--   VIDAN058  Цагаан сарын багц — 50 зочин     49,000₮   01.10–02.05
--   VIDAN059  Цагаан сарын багц — 100 зочин    98,000₮   01.10–02.05
--   VIDAN060  Цагаан сарын багц — 200 зочин   196,000₮   01.10–02.05
--   VIDAN061  Цагаан сарын гарын бэлэг         8,000₮   01.10–02.05
--   VIDAN062  «Зүрхнээсээ гэрэлт» бэлгийн багц  8,000₮   02.16–03.16
--   VIDAN063  Хүрэн манжингийн 28 хоног       77,000₮   04.01–05.31
--
--   · Бүгд ИДЭВХГҮЙ орно; доорх pg_cron нэг удаагийн ажлууд хугацаанд нь
--     нээж, хаана (0063-ын Шинэ жилийн багцтай ижил арга).
--   · И-баримтын нэгж үнэ (receipt_price) = хөтөлбөрийн 5-р хүснэгтийн үнэ;
--     нийлбэр нь багцын үнэтэй ЯГ тэнцүү байхыг доор шалгана.
--   · Хүргэлт: тусгай дүрэм байхгүй — 100,000₮-ийн босгоор (200 зочных
--     үнэгүй, бусад нь захиалагч төлнө — хөтөлбөрийн 4.1 №6, №10).
--   · Тайлбарын барааны нэрс сангийн бодит нэрээс угсрагдана.
-- ============================================================

-- ---------- 1) Багцын бараанууд (ИДЭВХГҮЙ) ----------
insert into public.products (
  sku, name_mn, slug, short_description, description, price, stock,
  brand_id, category_id, classification_code, is_active, is_new
)
select x.sku, x.name, x.slug, x.short, '', x.price, 0,
       (select id from public.brands where slug = 'vidan'),
       (select id from public.categories where slug = 'bagts'),
       '2399170', false, true
  from (values
    ('VIDAN058', 'Цагаан сарын багц — 50 зочин', 'tsagaan-saryn-bagts-50',
     'Цагаан сарын ширээнд 50 зочинд — даршилсан ногоо, салат, Махны мангас, зөгийн бал. Жорын хуудастай.', 49000),
    ('VIDAN059', 'Цагаан сарын багц — 100 зочин', 'tsagaan-saryn-bagts-100',
     'Цагаан сарын ширээнд 100 зочинд — даршилсан ногоо, салат, Махны мангас, зөгийн бал. Жорын хуудастай.', 98000),
    ('VIDAN060', 'Цагаан сарын багц — 200 зочин', 'tsagaan-saryn-bagts-200',
     'Цагаан сарын ширээнд 200 зочинд — даршилсан ногоо, салат, Махны мангас, зөгийн бал. Жорын хуудастай, хүргэлт үнэгүй.', 196000),
    ('VIDAN061', 'Цагаан сарын гарын бэлэг', 'tsagaan-saryn-garyn-beleg',
     'Зочиндоо өгөх гарын бэлэг — хүрэн манжингийн шүүс, смүүти, Алимхан нухаш, уутанд.', 8000),
    ('VIDAN062', '«Зүрхнээсээ гэрэлт» бэлгийн багц', 'zurhneesee-gerelt',
     'Байгууллагын 3.8, 3.18-ны бэлэг — хүрэн манжингийн шүүс, смүүти, нухаш, хэрэглэх зааврын хуудас, уутанд.', 8000),
    ('VIDAN063', 'Хүрэн манжингийн 28 хоног', 'huren-manjingiin-28-honog',
     '28 хоног өдөр бүр — 14 хүрэн манжингийн шүүс, 14 смүүти.', 77000)
  ) as x(sku, name, slug, short, price)
 where not exists (select 1 from public.products p where p.slug = x.slug);

-- ---------- 2) Бүрэлдэхүүн (тоо, и-баримтын нэгж үнэ) ----------
insert into public.product_bundle_items (bundle_id, component_id, quantity, receipt_price, sort_order)
select b.id, c.id, x.qty, x.price, x.ord
  from (values
    -- Цагаан сар 50 зочин: 6,200 + 7,200 + 2×7,150 + 2×4,800 + 2×3,900 + 3,900 = 49,000
    ('tsagaan-saryn-bagts-50',  'orgost-hemh-720g',        1, 6200, 1),
    ('tsagaan-saryn-bagts-50',  'orgost-hemh-900g',        1, 7200, 2),
    ('tsagaan-saryn-bagts-50',  'mahny-mangas-350g',       2, 7150, 3),
    ('tsagaan-saryn-bagts-50',  'huren-manjin-salat-520g', 2, 4800, 4),
    ('tsagaan-saryn-bagts-50',  'amtat-salat-520g',        2, 3900, 5),
    ('tsagaan-saryn-bagts-50',  'zogiin-bal-350g',         1, 3900, 6),
    -- 100 зочин = 2 дахин
    ('tsagaan-saryn-bagts-100', 'orgost-hemh-720g',        2, 6200, 1),
    ('tsagaan-saryn-bagts-100', 'orgost-hemh-900g',        2, 7200, 2),
    ('tsagaan-saryn-bagts-100', 'mahny-mangas-350g',       4, 7150, 3),
    ('tsagaan-saryn-bagts-100', 'huren-manjin-salat-520g', 4, 4800, 4),
    ('tsagaan-saryn-bagts-100', 'amtat-salat-520g',        4, 3900, 5),
    ('tsagaan-saryn-bagts-100', 'zogiin-bal-350g',         2, 3900, 6),
    -- 200 зочин = 4 дахин
    ('tsagaan-saryn-bagts-200', 'orgost-hemh-720g',        4, 6200, 1),
    ('tsagaan-saryn-bagts-200', 'orgost-hemh-900g',        4, 7200, 2),
    ('tsagaan-saryn-bagts-200', 'mahny-mangas-350g',       8, 7150, 3),
    ('tsagaan-saryn-bagts-200', 'huren-manjin-salat-520g', 8, 4800, 4),
    ('tsagaan-saryn-bagts-200', 'amtat-salat-520g',        8, 3900, 5),
    ('tsagaan-saryn-bagts-200', 'zogiin-bal-350g',         4, 3900, 6),
    -- Гарын бэлэг: 2,500 + 3,000 + 2,500 = 8,000
    ('tsagaan-saryn-garyn-beleg', 'huren-manjin-shuus-250ml',       1, 2500, 1),
    ('tsagaan-saryn-garyn-beleg', 'huren-manjin-alim-smuuti-250ml', 1, 3000, 2),
    ('tsagaan-saryn-garyn-beleg', 'alimhan-alimny-nuhash-180g',     1, 2500, 3),
    -- Зүрхнээсээ гэрэлт: 2,500 + 3,000 + 2,500 = 8,000
    ('zurhneesee-gerelt', 'huren-manjin-shuus-250ml',       1, 2500, 1),
    ('zurhneesee-gerelt', 'huren-manjin-alim-smuuti-250ml', 1, 3000, 2),
    ('zurhneesee-gerelt', 'huren-manjin-alim-nuhash-180g',  1, 2500, 3),
    -- 28 хоног: 14×2,500 + 14×3,000 = 77,000
    ('huren-manjingiin-28-honog', 'huren-manjin-shuus-250ml',       14, 2500, 1),
    ('huren-manjingiin-28-honog', 'huren-manjin-alim-smuuti-250ml', 14, 3000, 2)
  ) as x(bundle, slug, qty, price, ord)
  join public.products b on b.slug = x.bundle
  join public.products c on c.slug = x.slug
on conflict (bundle_id, component_id) do nothing;

-- ---------- 3) Тайлбар — сангийн бодит нэрээр ----------
update public.products b
   set description = 'Багцад орох бүтээгдэхүүн:' || E'\n'
       || (select string_agg(c.name_mn || ' — ' || bi.quantity || ' ш', E'\n' order by bi.sort_order)
             from public.product_bundle_items bi
             join public.products c on c.id = bi.component_id
            where bi.bundle_id = b.id)
       || case b.slug
            when 'tsagaan-saryn-bagts-50'    then E'\nЖорын хуудас, 1 хайрцаг.'
            when 'tsagaan-saryn-bagts-100'   then E'\nЖорын хуудас, 2 хайрцаг.'
            when 'tsagaan-saryn-bagts-200'   then E'\nЖорын хуудас, 4 хайрцаг. Хүргэлт үнэгүй.'
            when 'tsagaan-saryn-garyn-beleg' then E'\nБэлгийн уутанд.'
            when 'zurhneesee-gerelt'         then E'\nХэрэглэх зааврын хуудас, бэлгийн уутанд.'
            when 'huren-manjingiin-28-honog' then E'\n28 хоног өдөр бүр нэг шүүс эсвэл смүүти.'
            else ''
          end
 where b.slug in ('tsagaan-saryn-bagts-50', 'tsagaan-saryn-bagts-100', 'tsagaan-saryn-bagts-200',
                  'tsagaan-saryn-garyn-beleg', 'zurhneesee-gerelt', 'huren-manjingiin-28-honog')
   and b.description = '';

-- ---------- 4) Шалгалт: бүрэлдэхүүний тоо ба нийлбэр = үнэ ----------
do $$
declare r record;
begin
  for r in
    select b.slug, b.price, b.is_bundle, count(bi.*) as n,
           coalesce(sum(bi.quantity * bi.receipt_price), 0) as total
      from public.products b
      left join public.product_bundle_items bi on bi.bundle_id = b.id
     where b.slug in ('tsagaan-saryn-bagts-50', 'tsagaan-saryn-bagts-100', 'tsagaan-saryn-bagts-200',
                      'tsagaan-saryn-garyn-beleg', 'zurhneesee-gerelt', 'huren-manjingiin-28-honog')
     group by b.slug, b.price, b.is_bundle
  loop
    -- CASE-ийг хаалтанд — plpgsql IF нөхцөлийг эхний THEN дээр тасалдаг
    if r.total <> r.price or not r.is_bundle
       or r.n <> (case when r.slug like 'tsagaan-saryn-bagts-%' then 6
                       when r.slug = 'huren-manjingiin-28-honog' then 2
                       else 3 end) then
      raise exception '%: % бүрэлдэхүүн, нийлбэр % ≠ үнэ % (is_bundle=%)',
        r.slug, r.n, r.total, r.price, r.is_bundle;
    end if;
  end loop;
  if (select count(*) from public.products
       where slug in ('tsagaan-saryn-bagts-50', 'tsagaan-saryn-bagts-100', 'tsagaan-saryn-bagts-200',
                      'tsagaan-saryn-garyn-beleg', 'zurhneesee-gerelt', 'huren-manjingiin-28-honog')) <> 6 then
    raise exception 'Багцын бараа 6 биш байна';
  end if;
end $$;

-- ---------- 5) Худалдааны хугацаа (УБ) — нэг удаагийн pg_cron ----------
-- pg_cron UTC: УБ 00:00 = UTC өмнөх өдрийн 16:00.
-- Нээх: зөвхөн хугацаа дуусаагүй бол. Хаах: тухайн бараа, дараа нь "Багц"
-- ангилалд идэвхтэй бараа үлдээгүй бол ангилал. Ажил бүр өөрийгөө устгана.
do $$
declare
  j record;
begin
  for j in
    select * from (values
      ('bundle-tsagaan-sar-open',  '0 16 9 1 *',
       array['tsagaan-saryn-bagts-50','tsagaan-saryn-bagts-100','tsagaan-saryn-bagts-200','tsagaan-saryn-garyn-beleg'],
       'open',  timestamptz '2027-02-06 00:00+08'),
      ('bundle-tsagaan-sar-close', '0 16 5 2 *',
       array['tsagaan-saryn-bagts-50','tsagaan-saryn-bagts-100','tsagaan-saryn-bagts-200','tsagaan-saryn-garyn-beleg'],
       'close', null),
      ('bundle-zurhneesee-open',   '0 16 15 2 *', array['zurhneesee-gerelt'], 'open',  timestamptz '2027-03-17 00:00+08'),
      ('bundle-zurhneesee-close',  '0 16 16 3 *', array['zurhneesee-gerelt'], 'close', null),
      ('bundle-28-honog-open',     '0 16 31 3 *', array['huren-manjingiin-28-honog'], 'open',  timestamptz '2027-06-01 00:00+08'),
      ('bundle-28-honog-close',    '0 16 31 5 *', array['huren-manjingiin-28-honog'], 'close', null)
    ) as t(name, sched, slugs, kind, until)
  loop
    perform cron.unschedule(j.name) where exists (select 1 from cron.job where jobname = j.name);
    if j.kind = 'open' then
      perform cron.schedule(j.name, j.sched, format($job$
        update public.categories set is_active = true
         where slug = 'bagts' and now() < %L::timestamptz;
        update public.products set is_active = true
         where slug = any(%L::text[]) and now() < %L::timestamptz;
        select cron.unschedule(%L);
      $job$, j.until, j.slugs, j.until, j.name));
    else
      perform cron.schedule(j.name, j.sched, format($job$
        update public.products set is_active = false where slug = any(%L::text[]);
        update public.categories set is_active = false
         where slug = 'bagts'
           and not exists (select 1 from public.products p
                             join public.categories c on c.id = p.category_id
                            where c.slug = 'bagts' and p.is_active);
        select cron.unschedule(%L);
      $job$, j.slugs, j.name));
    end if;
  end loop;
end $$;
