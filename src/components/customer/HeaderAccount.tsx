"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { UserMenu } from "@/components/customer/UserMenu";
import { FruitToast } from "@/components/customer/FruitToast";
import { fifthOrderView, loyaltyMenu, type LoyaltyMenu } from "@/lib/loyalty";

type AccountState = {
  name: string | null;
  phone: string | null;
  isStaff: boolean;
  loyalty: LoyaltyMenu;
} | null;

export function HeaderAccount() {
  const [account, setAccount] = useState<AccountState>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    void supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!active || !user) {
        if (active) setLoaded(true);
        return;
      }
      const [{ data: profile }, { data: staff }, { data: loyaltyRow }, { data: fifth }] =
        await Promise.all([
          supabase.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle(),
          supabase.from("staff").select("id").eq("id", user.id).eq("is_active", true).maybeSingle(),
          // Урамшууллын хөтөлбөр (0058, 0059) — цэсний "Найзаа урих", "5 дахь"
          // мөрүүд; алдаа гарвал зүгээр нуугдана
          supabase.from("site_settings").select("value").eq("key", "loyalty").maybeSingle(),
          supabase.rpc("my_fifth_order_progress"),
        ]);
      const p = Array.isArray(fifth) ? fifth[0] : null;
      if (active) {
        setAccount({
          name: profile?.full_name ?? null,
          phone: profile?.phone ?? user.phone ?? null,
          isStaff: Boolean(staff),
          loyalty: loyaltyMenu({
            userId: user.id,
            isStaff: Boolean(staff),
            loyalty: loyaltyRow?.value,
            fifth: fifthOrderView(
              p
                ? {
                    active: !!p.active,
                    paidOrders: Number(p.paid_orders),
                    rewarded: !!p.rewarded,
                    amount: Number(p.amount),
                  }
                : null,
            ),
            now: new Date(),
          }),
        });
        setLoaded(true);
      }
    });
    return () => { active = false; };
  }, []);

  if (!loaded) return <div aria-hidden className="h-10 w-[86px] animate-pulse rounded-lg bg-ink-100" />;
  if (account) {
    return (
      <>
        <UserMenu
          name={account.name}
          phone={account.phone}
          isStaff={account.isStaff}
          loyalty={account.loyalty}
        />
        <FruitToast />
      </>
    );
  }
  return (
    <>
      <FruitToast demoOnly />
      <Link href="/login" className="rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-brand-700">
        Нэвтрэх
      </Link>
    </>
  );
}
