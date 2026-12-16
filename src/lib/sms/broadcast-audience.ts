/**
 * Масс SMS-ийн хүлээн авагчдыг сангаас ачаална (0047, 0067).
 * Cron (илгээх) ба Тохиргооны хуудас (тоо харуулах) хоёулаа ЭНИЙГ
 * ашиглана — тоо нь бодит илгээлттэй ижил байх ёстой.
 */
import "server-only";
import type { createAdminClient } from "@/lib/supabase/admin";
import {
  BROADCAST_AUDIENCES,
  audienceRecipients,
  type BroadcastAudience,
} from "@/lib/sms/recipients";

type Admin = ReturnType<typeof createAdminClient>;

async function allProfiles(admin: Admin) {
  const out: { id: string; phone: string | null }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await admin.from("profiles").select("id, phone").range(from, from + 999);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

/** Азтан шалгаруулалтад баримт бүртгүүлсэн дугаар (татгалзсан баримтынхыг оруулахгүй) */
async function rafflePhones(admin: Admin) {
  const out: string[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin
      .from("raffle_receipts")
      .select("phone")
      .neq("status", "rejected")
      .range(from, from + 999);
    if (error) break; // хүснэгт байхгүй (0064 ороогүй) — хоосон
    out.push(...(data ?? []).map((r) => r.phone));
    if (!data || data.length < 1000) break;
  }
  return out;
}

async function load(admin: Admin, needRaffle: boolean) {
  const [profiles, { data: staff }, raffle] = await Promise.all([
    allProfiles(admin),
    admin.from("staff").select("id"),
    needRaffle ? rafflePhones(admin) : Promise.resolve([] as string[]),
  ]);
  return { profiles, staffIds: new Set((staff ?? []).map((s) => s.id)), rafflePhones: raffle };
}

export async function loadAudiencePhones(admin: Admin, audience: BroadcastAudience): Promise<string[]> {
  const src = await load(admin, audience !== "all");
  return audienceRecipients({ audience, ...src });
}

export async function audienceCounts(admin: Admin): Promise<Record<BroadcastAudience, number>> {
  const src = await load(admin, true);
  const out = {} as Record<BroadcastAudience, number>;
  for (const a of BROADCAST_AUDIENCES) out[a] = audienceRecipients({ audience: a, ...src }).length;
  return out;
}
