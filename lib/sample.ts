import "server-only";
import { q, tx } from "./db";
import { calculate, type Rule, type TxType } from "./commission";
import { addDays, todayStr } from "./format";

const AGENTS = [
  { code: "DEMO01", kind: "customer", scope: "local", name: "សុខ វណ្ណា", gender: "M", phone: "012 345 678", country: "KH", city: "ភ្នំពេញ" },
  { code: "DEMO02", kind: "customer", scope: "local", name: "ម៉ៅ ស្រីពៅ", gender: "F", phone: "098 765 432", country: "KH", city: "សៀមរាប" },
  { code: "DEMO03", kind: "agent", scope: "international", name: "Somchai (Demo Agent)", gender: "M", phone: "+66 81 234 5678", country: "TH", city: "Bangkok" },
  { code: "DEMO04", kind: "agent", scope: "international", name: "Nguyen Van Minh (Demo)", gender: "M", phone: "+84 90 123 4567", country: "VN", city: "Ho Chi Minh" },
  { code: "DEMO05", kind: "agent", scope: "international", name: "Kim Ji-woo (Demo)", gender: "F", phone: "+82 10 1234 5678", country: "KR", city: "Seoul" },
];

// ប្រតិបត្តិការលុយចេញ-ចូល ១០ (ថ្ងៃមុន, ម៉ោង, ភ្នាក់ងារ, ប្រភេទ, ពី, ចំនួន, ទៅ, អ្នកផ្ញើ/ទទួល)
const TXS: [number, string, string, TxType, string, number, string, string][] = [
  [6, "08:35", "DEMO03", "send", "USD", 500, "THB", "Somsak Wong"],
  [5, "10:10", "DEMO03", "receive", "THB", 20000, "USD", "ចាន់ ដារា"],
  [5, "14:20", "DEMO01", "exchange", "USD", 300, "KHR", ""],
  [4, "09:05", "DEMO02", "exchange", "KHR", 820000, "USD", ""],
  [3, "11:45", "DEMO04", "send", "USD", 1200, "VND", "Tran Thi Lan"],
  [3, "16:30", "DEMO04", "receive", "VND", 15000000, "KHR", "លី សុភ័ក្រ"],
  [2, "09:50", "DEMO05", "send", "USD", 2000, "KRW", "Park Min-ho"],
  [1, "13:15", "DEMO05", "receive", "KRW", 1500000, "USD", "ហេង សុខា"],
  [0, "08:20", "DEMO01", "exchange", "USD", 150, "THB", ""],
  [0, "10:40", "DEMO02", "send", "USD", 800, "THB", "Nok Chaiyo"],
];

export async function sampleCounts() {
  const r = await q<{ a: number; t: number }>(
    "SELECT (SELECT count(*)::int FROM agents WHERE is_sample) a, (SELECT count(*)::int FROM transactions WHERE is_sample) t");
  return r[0];
}

export async function insertSampleData(userId: number | null) {
  await deleteSampleData();
  const [cur, rules, countries] = await Promise.all([
    q<{ code: string; rate_per_usd: number; decimals: number }>("SELECT code, rate_per_usd, decimals FROM currencies"),
    q<Rule>(`SELECT id, name, scope, region, country_code, agent_id, tx_type, percent, fixed_usd, min_fee_usd, max_fee_usd,
               amount_from_usd, amount_to_usd, active FROM commission_rules WHERE active`),
    q<{ code: string; region: string }>("SELECT code, region FROM countries"),
  ]);
  const curMap = Object.fromEntries(cur.map((c) => [c.code, c]));
  const region = Object.fromEntries(countries.map((c) => [c.code, c.region]));
  const today = todayStr();
  return tx(async (c) => {
    // ធានាថារូបិយប័ណ្ណដែលត្រូវការ ត្រូវបានប្រើ
    await c.query("UPDATE currencies SET active = TRUE WHERE code = ANY($1)", [["USD", "KHR", "THB", "VND", "KRW"]]);
    const ids: Record<string, { id: number; country: string | null }> = {};
    for (const a of AGENTS) {
      const country = region[a.country] !== undefined ? a.country : null;
      const r = await c.query(
        `INSERT INTO agents (code, kind, scope, full_name, gender, phone, country_code, city, note, is_sample)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'ទិន្នន័យគំរូ / Sample',TRUE) RETURNING id`,
        [a.code, a.kind, a.scope, a.name, a.gender, a.phone, country, a.city]);
      ids[a.code] = { id: Number(r.rows[0].id), country };
    }
    let n = 0;
    for (const [i, [ago, time, code, type, from, amount, to, cp]] of TXS.entries()) {
      const F = curMap[from], T = curMap[to];
      if (!F || !T) continue;
      const ag = ids[code];
      const r = calculate({
        rules, agent: { id: ag.id, country_code: ag.country, region: ag.country ? region[ag.country] ?? null : null },
        txType: type, from: F, to: T, amount, feeMode: "deduct",
      });
      const d = addDays(today, -ago);
      await c.query(
        `INSERT INTO transactions (tx_no, ref_code, agent_id, tx_type, tx_date, tx_time, from_currency, from_amount, to_currency, rate, market_rate,
           fee_mode, commission_rule_id, commission_percent, commission_amount, commission_usd, net_amount, total_in, to_amount, in_usd, out_usd,
           fx_profit_usd, profit_usd, counterparty_name, note, status, created_by, is_sample)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'deduct',$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,'ទិន្នន័យគំរូ / Sample','completed',$24,TRUE)`,
        [`TX${d.slice(2).replace(/-/g, "")}-S${String(i + 1).padStart(2, "0")}`, `DEMO-FT${String(1001 + i)}`, ag.id, type, d, time,
         from, amount, to, r.rate, r.marketRate, r.rule?.id ?? null, r.percent, r.fee, r.feeUsd, r.net, r.totalIn, r.toAmount,
         r.inUsd, r.outUsd, r.fxProfitUsd, r.profitUsd, cp, userId]);
      n++;
    }
    return { agents: AGENTS.length, transactions: n };
  });
}

export async function deleteSampleData() {
  return tx(async (c) => {
    const t = await c.query("DELETE FROM transactions WHERE is_sample OR agent_id IN (SELECT id FROM agents WHERE is_sample)");
    const a = await c.query("DELETE FROM agents WHERE is_sample");
    return { transactions: t.rowCount ?? 0, agents: a.rowCount ?? 0 };
  });
}
