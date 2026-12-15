/**
 * POST /api/raffle — баримт бүртгэх (0064, хөтөлбөр 4.5).
 *
 * FormData: phone, ddtd (байвал), image (JPEG, хөтөч дээр 1600px болгож шахсан).
 * Автоматаар и-баримтад бүртгэгдсэн баримтад ДДТД хэвлэгддэггүй — тэр
 * үед зургаар л бүртгэнэ (давхардлыг зургийн хэшээр, азтныг эх баримтаар).
 * Нэвтрэх шаардлагагүй — шинэ хэрэглэгчийн дугаар цуглуулах зорилготой.
 * Хамгаалалт: ДДТД ба зураг давхардахгүй (санд unique), нэг IP цагт 15,
 * нэг дугаар нэг шалгаруулалтад 50 баримтаас хэтрэхгүй. Азтныг тодруулахад
 * баримтыг админ шалгана.
 */
import { createHash, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { normalizeDdtd, normalizeRafflePhone, DDTD_LENGTH } from "@/lib/raffle";
import { getPhoneTickets, getRaffleState, RAFFLE_BUCKET } from "@/lib/queries/raffle";

export const dynamic = "force-dynamic";

const MAX_BYTES = 4 * 1024 * 1024;
const MAX_PER_IP_HOUR = 15;
const MAX_PER_PHONE_ROUND = 50;

type Result =
  | { ok: true; tickets: number; receipts: number; orders: number }
  | { ok: false; error: string };

function fail(error: string, status = 400) {
  return NextResponse.json<Result>({ ok: false, error }, { status });
}

export async function POST(req: Request) {
  const { open } = await getRaffleState();
  if (!open) return fail("Баримт бүртгэх хугацаа дууссан байна.");

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("Мэдээлэл уншиж чадсангүй. Дахин оролдоно уу.");
  }

  const phone = normalizeRafflePhone(String(form.get("phone") ?? ""));
  if (!phone) return fail("Утасны дугаараа зөв оруулна уу (8 оронтой).");

  // ДДТД заавал биш — оруулсан бол 33 оронтой байх ёстой
  const ddtdRaw = String(form.get("ddtd") ?? "");
  const ddtd = ddtdRaw.replace(/\D/g, "") ? normalizeDdtd(ddtdRaw) : null;
  if (ddtdRaw.replace(/\D/g, "") && !ddtd) {
    return fail(`ДДТД нь баримт дээрх ${DDTD_LENGTH} оронтой тоо байна. Дахин шалгана уу.`);
  }

  const image = form.get("image");
  if (!(image instanceof File) || image.size === 0) return fail("Баримтын зургаа оруулна уу.");
  if (image.size > MAX_BYTES) return fail("Зураг хэт том байна (4MB хүртэл).");
  const bytes = Buffer.from(await image.arrayBuffer());
  // JPEG эсэхийг агуулгаар нь шалгана (хөтөч дээр JPEG болгож шахдаг)
  if (!(bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)) {
    return fail("Зөвхөн зураг (JPG) оруулна уу.");
  }
  const sha = createHash("sha256").update(bytes).digest("hex");

  const admin = createAdminClient();

  // Хэт олон илгээлтээс сэргийлнэ — IP-г хадгалахгүй, давстай хэш л
  const ip = (req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip") ?? "").split(",")[0].trim();
  const ipHash = ip
    ? createHash("sha256")
        .update(`${ip}|${process.env.SUPABASE_SERVICE_ROLE_KEY ?? ""}`)
        .digest("hex")
        .slice(0, 32)
    : null;
  if (ipHash) {
    const { count } = await admin
      .from("raffle_receipts")
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .gte("created_at", new Date(Date.now() - 3600_000).toISOString());
    if ((count ?? 0) >= MAX_PER_IP_HOUR) {
      return fail("Хэт олон баримт илгээлээ. Түр хүлээгээд дахин оролдоно уу.", 429);
    }
  }
  const { count: phoneCount } = await admin
    .from("raffle_receipts")
    .select("id", { count: "exact", head: true })
    .eq("round_id", open.id)
    .eq("phone", phone);
  if ((phoneCount ?? 0) >= MAX_PER_PHONE_ROUND) {
    return fail("Энэ дугаараар бүртгэх баримтын дээд хязгаарт хүрсэн байна.", 429);
  }

  // Давхардлыг зураг байршуулахаас ӨМНӨ шалгана (эцсийн хамгаалалт нь санд unique)
  const { data: dup } = await admin
    .from("raffle_receipts")
    .select("ddtd, image_sha256")
    .or(ddtd ? `ddtd.eq.${ddtd},image_sha256.eq.${sha}` : `image_sha256.eq.${sha}`)
    .limit(1);
  if (dup?.length) {
    return fail(
      ddtd && dup[0].ddtd === ddtd
        ? "Энэ баримт өмнө нь бүртгэгдсэн байна."
        : "Энэ зураг өмнө нь бүртгэгдсэн байна. Өөр баримтын зураг оруулна уу.",
      409,
    );
  }

  const path = `${open.id}/${randomUUID()}.jpg`;
  const { error: upErr } = await admin.storage
    .from(RAFFLE_BUCKET)
    .upload(path, bytes, { contentType: "image/jpeg", upsert: false });
  if (upErr) {
    console.error("[raffle] зураг байршуулж чадсангүй:", upErr.message);
    return fail("Зураг хадгалж чадсангүй. Дахин оролдоно уу.", 500);
  }

  // Нэвтэрсэн бол хэрэглэгчтэй холбоно (заавал биш)
  let userId: string | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    userId = data.user?.id ?? null;
  } catch {
    userId = null;
  }

  const { error: insErr } = await admin.from("raffle_receipts").insert({
    round_id: open.id,
    phone,
    ddtd,
    image_path: path,
    image_sha256: sha,
    user_id: userId,
    ip_hash: ipHash,
  });
  if (insErr) {
    await admin.storage.from(RAFFLE_BUCKET).remove([path]);
    if (insErr.code === "23505") return fail("Энэ баримт өмнө нь бүртгэгдсэн байна.", 409);
    console.error("[raffle] бүртгэж чадсангүй:", insErr.message);
    return fail("Бүртгэж чадсангүй. Дахин оролдоно уу.", 500);
  }

  const t = await getPhoneTickets(open.id, phone);
  return NextResponse.json<Result>({ ok: true, ...t });
}
