import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /**
   * Барааны холбоос (slug) солигдоход хуучин холбоос ажилласаар байх ёстой —
   * хуваалцсан линк, хайлтын систем, хэрэглэгчийн сагсанд хадгалагдсан
   * холбоос 404 болохгүй. Slug солих бүрд энд мөр нэмнэ.
   * (Хуучин захиалга slug хадгалдаггүй — order_items-д нэр, product_id л бий.)
   */
  async redirects() {
    return [
      // 2026-10-14: зөгийн бал VIDAN022 нь 920г (агуулахын файлаар баталсан)
      {
        source: "/products/zogiin-bal-720g",
        destination: "/products/zogiin-bal-920g",
        permanent: true,
      },
      // 2026-10-26: масс SMS-ийн холбоос. CallPro Facebook-ийн холбоосыг
      // "unverified links" гэж татгалздаг тул vidan.mn-ээр дамжуулна.
      // Түр зуурын урамшуулал тул permanent биш (кэшлэгдэхгүй).
      {
        source: "/aztan",
        destination: "https://www.facebook.com/share/p/1CZk2V7kZj/",
        permanent: false,
      },
      // 2026-12-11: SEO аудит — Search Console-д 404 болж байсан 6 хуучин
      // холбоос. Гурав нь санд нэр таарсан бараа, гурав нь яг таарах бараа
      // алга тул ангиллын хуудас руу (хэрэглэгч ойролцоо барааг тэндээс олно).
      {
        source: "/products/khuren-manjin-salat-550g",
        destination: "/products/huren-manjin-salat-520g",
        permanent: true,
      },
      {
        source: "/products/guzeelzgenii-chanamal-450",
        destination: "/products/guzeelzgenii-chanamal-350g",
        permanent: true,
      },
      {
        source: "/products/alim-luuvangiin-nukhash-200",
        destination: "/products/alim-luuvan-organik-200g",
        permanent: true,
      },
      {
        source: "/products/loolii-salat-500",
        destination: "/categories/darshil",
        permanent: true,
      },
      {
        source: "/products/alim-chavganii-nukhash-200",
        destination: "/categories/nuhash",
        permanent: true,
      },
      {
        source: "/products/chavganii-compot-1l",
        destination: "/categories/compote",
        permanent: true,
      },
      // (next.config нь src-ээс импорт хийдэггүй тул тугийг шууд уншина —
      //  src/lib/fruit-preview.ts-ийн FRUIT_PREVIEW-тэй ижил нөхцөл.)
      // 2026-12-11: жимсний ангилал санд идэвхгүй тул /categories/shinekhen-jims
      // 404 буцаадаг. Жимсийг Google-д НЭГ хүчтэй хуудсаар үзүүлнэ гэж эзэн
      // шийдсэн (хоёр хуудас ижил 7 барааг харуулбал давхардал үүснэ) тул
      // эрхийг нь /brands/vidan-fruit дээр нэгтгэнэ.
      ...(process.env.NEXT_PUBLIC_FRUIT_PREVIEW !== "0"
        ? [
            {
              source: "/categories/shinekhen-jims",
              destination: "/brands/vidan-fruit",
              permanent: true,
            },
          ]
        : []),
    ];
  },
  images: {
    // Vercel-ийн оновчлогчийн оронд Supabase-ийн хувиргагч (см. image-loader.ts).
    // Үнэгүй хязгаар 11-02-нд дуусч, кэшгүй өргөн бүр 402 буцаадаг болсон.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    minimumCacheTTL: 86400,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cppqssgojhonkhvavfth.supabase.co",
        pathname: "/storage/v1/object/public/products/**",
      },
      {
        protocol: "https",
        hostname: "cppqssgojhonkhvavfth.supabase.co",
        pathname: "/storage/v1/object/public/avatars/**",
      },
    ],
  },
};

export default nextConfig;
