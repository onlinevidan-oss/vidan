-- «Дууссан» барааны хуудсыг үлдээх (keep_page)
--
-- Шалтгаан: бараа `is_active=false` болмогц хуудас нь 404 болдог. Search
-- Console-д 7 ийм хаяг "Not found (404)" болж, Google-ийн индексээс хасагдаж
-- байна — хайлтаар хуримтлуулсан зэрэглэл нь мөн алга болно. Бараа буцаж
-- ирэхэд тэр зэрэглэлийг шинээс эхлэн олох хэрэг гарна.
--
-- Шийдэл: `keep_page=true` үед хуудас 200-аар үлдэж, "Одоогоор байхгүй" гэж
-- харагдана (сагсны товч идэвхгүй, JSON-LD нь OutOfStock). Индексэд үлдэнэ.
--
-- ⚠️ RLS: `products` дээрх нийтийн полиси нь `using (is_active)` байсан тул
-- query-ийн шүүлтүүр хасахад ХҮРЭЛЦЭХГҮЙ — anon түлхүүр мөрийг огт уншихгүй.
-- Тиймээс полисийг өргөтгөнө. Аюулгүй эсэхийг шалгасан: нийтийн бусад бүх
-- query (жагсаалт, нүүр, холбоотой бараа, sitemap, checkout) `is_active`-ийг
-- тус тусад нь шүүдэг тул идэвхгүй бараа тэнд ГАРАХГҮЙ. Цорын ганц задгай
-- газар болох useCartPriceSync-д кодоос шүүлтүүр нэмсэн.
--
-- Дахин ажиллуулахад аюулгүй.

alter table public.products
  add column if not exists keep_page boolean not null default false;

comment on column public.products.keep_page is
  'Бараа идэвхгүй болсон ч хуудсыг нь 200-аар үлдээх эсэх. Хайлтын '
  'зэрэглэлээ хадгалах зорилготой — "Одоогоор байхгүй" гэж харагдана. '
  'Жагсаалт, нүүр, sitemap-д ОРОХГҮЙ, зөвхөн шууд хаягаар нээгдэнэ.';

-- Нийтийн уншлагын полисийг өргөтгөх
drop policy if exists "Products: public read active" on public.products;
create policy "Products: public read active" on public.products
  for select using (is_active or keep_page);

-- Хайлт: keep_page цөөхөн тул хэсэгчилсэн индекс
create index if not exists products_keep_page_idx
  on public.products (keep_page) where keep_page;

-- Эзний баталсан 7 бараа (2026-12-10). Бүгд SKU, баркодтой жинхэнэ бараа —
-- "Нөөц ·" гэсэн дотоод бүртгэлийн мөр болон хуучин Bunio сокууд ОРООГҮЙ.
update public.products set keep_page = true
where slug in (
  'orgost-hemh-ulaan-looltoi-900g',  -- VIDAN005 Өргөст хэмх Улаан лоольтой 920г
  'moogtei-lecho-520g',              -- VIDAN009 Мөөгтэй Лечо 550г
  'hadny-kompot-720g',               -- VIDAN013 Хадны компот 740г
  'chavgany-kompot-740g',            -- VIDAN015 Чавганы компот 740г
  'intooryn-chanamal-350g',          -- VIDAN017 Интоорын чанамал 350г
  'had-jimsnii-chanamal-350g',       -- VIDAN018 Хад Жимсний чанамал 350г
  'alim-boorolzgono-organik-200g'    -- VIDAN034 Алим, Бөөрөлзгөнө органик 200г
);
