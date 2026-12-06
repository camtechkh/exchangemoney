"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { q } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const n = (fd: FormData, k: string) => { const v = s(fd, k); return v === "" ? null : Number(v); };

export async function saveRule(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id") || 0);
  const scope = ["default", "region", "country", "agent"].includes(s(fd, "scope")) ? s(fd, "scope") : "default";
  const txType = ["exchange", "send", "receive"].includes(s(fd, "tx_type")) ? s(fd, "tx_type") : null;
  const vals = [
    s(fd, "name"), scope,
    scope === "region" ? s(fd, "region") || null : null,
    scope === "country" ? s(fd, "country_code") || null : null,
    scope === "agent" ? Number(fd.get("agent_id")) || null : null,
    txType, n(fd, "percent") ?? 0, n(fd, "fixed_usd") ?? 0, n(fd, "min_fee_usd"), n(fd, "max_fee_usd"),
    n(fd, "amount_from_usd"), n(fd, "amount_to_usd"), fd.get("active") === "on", s(fd, "note"),
  ];
  if (id) {
    await q(`UPDATE commission_rules SET name=$1, scope=$2, region=$3, country_code=$4, agent_id=$5, tx_type=$6, percent=$7,
              fixed_usd=$8, min_fee_usd=$9, max_fee_usd=$10, amount_from_usd=$11, amount_to_usd=$12, active=$13, note=$14 WHERE id=$15`, [...vals, id]);
  } else {
    await q(`INSERT INTO commission_rules (name, scope, region, country_code, agent_id, tx_type, percent, fixed_usd, min_fee_usd,
              max_fee_usd, amount_from_usd, amount_to_usd, active, note) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`, vals);
  }
  revalidatePath("/commissions");
  redirect("/commissions?ok=1");
}

export async function deleteRule(fd: FormData) {
  await requireAdmin();
  await q("DELETE FROM commission_rules WHERE id = $1", [Number(fd.get("id"))]);
  revalidatePath("/commissions");
  redirect("/commissions");
}
