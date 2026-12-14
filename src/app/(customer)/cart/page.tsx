import { CartView } from "@/components/customer/CartView";
import { getPublicCommerceSettings } from "@/lib/queries/public-settings";
import { getCurrentStaff } from "@/lib/queries/staff";
import { isFruitRole } from "@/lib/staff-rules";
import { getFruitProductIdsPublic, getShippingBoxIdsPublic } from "@/lib/queries/fruit-public";
import { getBundleIdsPublic } from "@/lib/queries/bundles";

export const metadata = { title: "Сагс", robots: { index: false, follow: false } };

export default async function CartPage() {
  const [settings, staff, fruitIds, boxIds, bundleIds] = await Promise.all([
    getPublicCommerceSettings(),
    getCurrentStaff(),
    getFruitProductIdsPublic(),
    getShippingBoxIdsPublic(),
    getBundleIdsPublic(),
  ]);
  return (
    <CartView
      settings={settings}
      isStaff={!!staff && !isFruitRole(staff.role)}
      fruitIds={fruitIds}
      boxIds={boxIds}
      bundleIds={bundleIds}
    />
  );
}
