"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { q, tx } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { syncRates } from "@/lib/rates";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function saveCurrencies(fd: FormData) {
  await requireAdmin();
  const codes = fd.getAll("code").map(String);
  await tx(async (c) => {
    for (const code of codes) {
      const rate = Number(s(fd, `rate_${code}`));
      if (!(rate > 0)) continue;
      await c.query(
        `UPDATE currencies SET name_kh=$2, name_en=$3, symbol=$4, decimals=$6, sort_order=$7, active=$8, rate_locked=$9,
           rate_source = CASE WHEN rate_per_usd <> $5 THEN 'manual' ELSE rate_source END,
           updated_at = CASE WHEN rate_per_usd <> $5 THEN now() ELSE updated_at END,
           rate_per_usd=$5
         WHERE code=$1`,
        [code, s(fd, `name_kh_${code}`), s(fd, `name_en_${code}`), s(fd, `symbol_${code}`), rate,
         Number(s(fd, `decimals_${code}`)) || 0, Number(s(fd, `sort_${code}`)) || 100,
         code === "USD" || fd.get(`active_${code}`) === "on", fd.get(`lock_${code}`) === "on"]
      );
    }
  });
  revalidatePath("/", "layout");
  redirect("/currencies?ok=1");
}

export async function addCurrency(fd: FormData) {
  await requireAdmin();
  const code = s(fd, "code").toUpperCase().slice(0, 6);
  const rate = Number(s(fd, "rate_per_usd"));
  if (!code || !(rate > 0)) redirect("/currencies?err=1");
  await q(
    `INSERT INTO currencies (code, name_kh, name_en, symbol, rate_per_usd, decimals) VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (code) DO NOTHING`,
    [code, s(fd, "name_kh"), s(fd, "name_en"), s(fd, "symbol"), rate, Number(s(fd, "decimals")) || 0]
  );
  revalidatePath("/currencies");
  redirect("/currencies?ok=1");
}

export async function deleteCurrency(fd: FormData) {
  await requireAdmin();
  const code = String(fd.get("id"));
  const used = await q<{ n: number }>(
    "SELECT count(*)::int n FROM transactions WHERE from_currency=$1 OR to_currency=$1", [code]);
  if (used[0].n > 0 || code === "USD") redirect("/currencies?err=used");
  await q("UPDATE countries SET currency_code = NULL WHERE currency_code = $1", [code]);
  await q("DELETE FROM currencies WHERE code = $1", [code]);
  revalidatePath("/currencies");
  redirect("/currencies");
}

export async function syncRatesAction(fd: FormData) {
  await requireAdmin();
  const scope = fd.get("scope") === "all" ? "all" : "active";
  let res: Awaited<ReturnType<typeof syncRates>>;
  try {
    res = await syncRates(scope);
  } catch {
    redirect("/currencies?err=sync");
  }
  revalidatePath("/", "layout");
  redirect(`/currencies?synced=${res.n}&src=${encodeURIComponent(res.source + (res.nbc ? " + NBC" : ""))}`);
}
