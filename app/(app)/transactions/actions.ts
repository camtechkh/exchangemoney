"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { q, q1, tx } from "@/lib/db";
import { requireUser, requireAdmin } from "@/lib/auth";
import { getCurrencies, getRules } from "@/lib/data";
import { calculate, type FeeMode, type TxType } from "@/lib/commission";
import { isDate } from "@/lib/format";

export type TxFormState = { error?: string; field?: string } | undefined;

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const n = (fd: FormData, k: string) => {
  const v = s(fd, k).replace(/,/g, "");
  return v === "" ? null : Number(v);
};

export async function saveTransaction(_: TxFormState, fd: FormData): Promise<TxFormState> {
  const user = await requireUser();
  const id = Number(fd.get("id") || 0);
  const agentId = Number(fd.get("agent_id") || 0);
  const refCode = s(fd, "ref_code");
  const txType = (["exchange", "send", "receive"].includes(s(fd, "tx_type")) ? s(fd, "tx_type") : "exchange") as TxType;
  const txDate = s(fd, "tx_date");
  const txTime = s(fd, "tx_time");
  const fromCode = s(fd, "from_currency");
  const toCode = s(fd, "to_currency");
  const amount = n(fd, "from_amount");
  const rateIn = n(fd, "rate");
  const feeMode = (s(fd, "fee_mode") === "add" ? "add" : "deduct") as FeeMode;
  const feeOverride = fd.get("fee_override_on") === "on" ? n(fd, "fee_override") : null;
  const status = ["completed", "pending", "cancelled"].includes(s(fd, "status")) ? s(fd, "status") : "completed";
  const andNew = s(fd, "intent") === "new";

  if (!agentId) return { error: "required", field: "agent_id" };
  if (!refCode) return { error: "required", field: "ref_code" };
  if (!isDate(txDate)) return { error: "required", field: "tx_date" };
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(txTime)) return { error: "required", field: "tx_time" };
  if (!amount || amount <= 0 || !isFinite(amount)) return { error: "required", field: "from_amount" };

  const [currencies, rules, agent, dup] = await Promise.all([
    getCurrencies(),
    getRules(true),
    q1<{ id: number; country_code: string | null; region: string | null }>(
      "SELECT a.id, a.country_code, c.region FROM agents a LEFT JOIN countries c ON c.code = a.country_code WHERE a.id = $1",
      [agentId]
    ),
    q1<{ tx_no: string }>(
      "SELECT tx_no FROM transactions WHERE ref_code = $1 AND id <> $2 AND status <> 'cancelled' LIMIT 1",
      [refCode, id]
    ),
  ]);
  if (!agent) return { error: "required", field: "agent_id" };
  if (dup && fd.get("allow_dup") !== "on") return { error: "dup", field: "ref_code" };
  const from = currencies.find((c) => c.code === fromCode);
  const to = currencies.find((c) => c.code === toCode);
  if (!from || !to) return { error: "required", field: "from_currency" };

  const r = calculate({ rules, agent, txType, from, to, amount, rate: rateIn, feeMode, feeOverride });

  const vals = [
    refCode, agentId, txType, txDate, txTime, fromCode, amount, toCode, r.rate, r.marketRate, feeMode,
    feeOverride != null ? null : r.rule?.id ?? null, r.percent, r.fee, r.feeUsd, r.net, r.totalIn, r.toAmount,
    r.inUsd, r.outUsd, r.fxProfitUsd, r.profitUsd, s(fd, "counterparty_name"), s(fd, "counterparty_phone"), s(fd, "note"), status,
  ];

  const newId = await tx(async (c) => {
    if (id) {
      await c.query(
        `UPDATE transactions SET ref_code=$1, agent_id=$2, tx_type=$3, tx_date=$4, tx_time=$5, from_currency=$6, from_amount=$7,
           to_currency=$8, rate=$9, market_rate=$10, fee_mode=$11, commission_rule_id=$12, commission_percent=$13,
           commission_amount=$14, commission_usd=$15, net_amount=$16, total_in=$17, to_amount=$18, in_usd=$19, out_usd=$20,
           fx_profit_usd=$21, profit_usd=$22, counterparty_name=$23, counterparty_phone=$24, note=$25, status=$26, updated_at=now()
         WHERE id=$27`,
        [...vals, id]
      );
      return id;
    }
    const key = "tx_" + txDate.replace(/-/g, "");
    const cnt = await c.query(
      `INSERT INTO counters(key, value) VALUES ($1, 1) ON CONFLICT (key) DO UPDATE SET value = counters.value + 1 RETURNING value`,
      [key]
    );
    const txNo = `TX${txDate.slice(2).replace(/-/g, "")}-${String(cnt.rows[0].value).padStart(4, "0")}`;
    const ins = await c.query(
      `INSERT INTO transactions (ref_code, agent_id, tx_type, tx_date, tx_time, from_currency, from_amount, to_currency, rate,
         market_rate, fee_mode, commission_rule_id, commission_percent, commission_amount, commission_usd, net_amount, total_in,
         to_amount, in_usd, out_usd, fx_profit_usd, profit_usd, counterparty_name, counterparty_phone, note, status, tx_no, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28) RETURNING id`,
      [...vals, txNo, user.uid]
    );
    return Number(ins.rows[0].id);
  });

  revalidatePath("/transactions");
  revalidatePath("/");
  if (andNew) redirect(`/transactions/new?saved=${newId}&agent=${agentId}&type=${txType}&from=${fromCode}&to=${toCode}`);
  redirect(`/transactions/${newId}?saved=1`);
}

export async function deleteTransaction(fd: FormData) {
  await requireAdmin();
  await q("DELETE FROM transactions WHERE id = $1", [Number(fd.get("id"))]);
  revalidatePath("/transactions");
  redirect("/transactions");
}

export async function setTxStatus(fd: FormData) {
  await requireUser();
  const id = Number(fd.get("id"));
  const st = String(fd.get("status"));
  if (!["completed", "pending", "cancelled"].includes(st)) return;
  await q("UPDATE transactions SET status = $2, updated_at = now() WHERE id = $1", [id, st]);
  revalidatePath(`/transactions/${id}`);
  redirect(`/transactions/${id}`);
}
