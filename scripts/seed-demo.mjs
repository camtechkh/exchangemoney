// បញ្ចូលទិន្នន័យសាកល្បង (ភ្នាក់ងារ + ប្រតិបត្តិការ ៩០ ថ្ងៃ) — សម្រាប់សាកល្បងតែប៉ុណ្ណោះ
// ប្រើ: npm run db:seed-demo
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
for (const f of [".env.local", ".env"]) {
  const p = path.join(__dirname, "..", f);
  if (!fs.existsSync(p)) continue;
  for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const c = new pg.Client({ connectionString: url, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false } });
await c.connect();

const agents = [
  ["AG00001", "agent", "local", "សុខ ចាន់ថា", "M", "012345678", "KH", "ភ្នំពេញ"],
  ["AG00002", "agent", "local", "ចាន់ សុភា", "F", "098765432", "KH", "សៀមរាប"],
  ["AG00003", "agent", "international", "Somchai Prasert", "M", "+66812345678", "TH", "Bangkok"],
  ["AG00004", "agent", "international", "Nguyen Van An", "M", "+84901234567", "VN", "Ho Chi Minh"],
  ["AG00005", "agent", "international", "Kim Min-ji", "F", "+821012345678", "KR", "Seoul"],
  ["AG00006", "agent", "international", "Li Wei", "M", "+8613812345678", "CN", "Shenzhen"],
  ["CU00001", "customer", "local", "ហេង ដារ៉ា", "M", "077889900", "KH", "បាត់ដំបង"],
  ["CU00002", "customer", "local", "លី ស្រីនាង", "F", "016223344", "KH", "ភ្នំពេញ"],
  ["AG00007", "agent", "international", "Tanaka Yuki", "F", "+819012345678", "JP", "Tokyo"],
  ["AG00008", "agent", "international", "Ahmad Razak", "M", "+60123456789", "MY", "Kuala Lumpur"],
];
for (const a of agents) {
  await c.query(
    `INSERT INTO agents (code, kind, scope, full_name, gender, phone, country_code, city) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (code) DO NOTHING`, a);
}
await c.query(`INSERT INTO counters(key,value) VALUES ('agent_AG',8),('agent_CU',2) ON CONFLICT (key) DO UPDATE SET value = GREATEST(counters.value, EXCLUDED.value)`);

// ច្បាប់កម្រៃគំរូ
const has = await c.query("SELECT count(*)::int n FROM commission_rules WHERE scope <> 'default'");
if (has.rows[0].n === 0) {
  await c.query(`INSERT INTO commission_rules (name, scope, country_code, percent, fixed_usd) VALUES
    ('Thailand 1.5%', 'country', 'TH', 1.5, 0), ('Vietnam 1.2%', 'country', 'VN', 1.2, 0), ('Korea 2% + $2', 'country', 'KR', 2, 2)`);
  await c.query(`INSERT INTO commission_rules (name, scope, region, percent, fixed_usd, min_fee_usd) VALUES ('East Asia 1.8%', 'region', 'East Asia', 1.8, 0, 3)`);
  await c.query(`INSERT INTO commission_rules (name, scope, agent_id, percent, tx_type) SELECT 'VIP 0.5%', 'agent', id, 0.5, NULL FROM agents WHERE code='AG00001'`);
  await c.query(`INSERT INTO commission_rules (name, scope, percent, tx_type) VALUES ('Exchange 0.3%', 'default', 0.3, 'exchange')`);
}

const cur = Object.fromEntries((await c.query("SELECT code, rate_per_usd::float r, decimals FROM currencies")).rows.map((r) => [r.code, r]));
const ags = (await c.query("SELECT a.id, a.country_code, co.currency_code FROM agents a LEFT JOIN countries co ON co.code=a.country_code")).rows;
const rules = (await c.query("SELECT * FROM commission_rules WHERE active")).rows.map((r) => ({ ...r, percent: +r.percent, fixed_usd: +r.fixed_usd, min_fee_usd: r.min_fee_usd == null ? null : +r.min_fee_usd, max_fee_usd: r.max_fee_usd == null ? null : +r.max_fee_usd }));
const regionOf = Object.fromEntries((await c.query("SELECT code, region FROM countries")).rows.map((r) => [r.code, r.region]));
const W = { agent: 4, country: 3, region: 2, default: 1 };
function rule(a, type) {
  let best = null, bs = -1;
  for (const r of rules) {
    if (r.tx_type && r.tx_type !== type) continue;
    if (r.scope === "agent" && r.agent_id !== a.id) continue;
    if (r.scope === "country" && r.country_code !== a.country_code) continue;
    if (r.scope === "region" && r.region !== regionOf[a.country_code]) continue;
    const s = W[r.scope] * 100 + (r.tx_type ? 10 : 0);
    if (s > bs) { best = r; bs = s; }
  }
  return best;
}
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const round = (n, d) => Math.round(n * 10 ** d) / 10 ** d;

const exists = await c.query("SELECT count(*)::int n FROM transactions");
if (exists.rows[0].n > 0) { console.log("ℹ️  មានប្រតិបត្តិការរួចហើយ — រំលង"); await c.end(); process.exit(0); }

const today = new Date(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Phnom_Penh" }).format(new Date()) + "T00:00:00Z");
let count = 0;
for (let d = 89; d >= 0; d--) {
  const day = new Date(today); day.setUTCDate(day.getUTCDate() - d);
  const ds = day.toISOString().slice(0, 10);
  const n = Math.floor(rnd(4, 12) * (1 + (89 - d) / 120));
  for (let i = 0; i < n; i++) {
    const a = pick(ags);
    const type = a.country_code === "KH" ? pick(["exchange", "exchange", "send", "receive"]) : pick(["send", "receive", "send"]);
    let from = "USD", to = a.currency_code || "KHR";
    if (type === "exchange") { from = pick(["USD", "USD", "THB", "KHR"]); to = from === "USD" ? pick(["KHR", "THB"]) : "USD"; }
    if (type === "receive") { from = a.currency_code && a.currency_code !== "KHR" ? a.currency_code : "USD"; to = pick(["USD", "KHR"]); }
    if (from === to) to = from === "USD" ? "KHR" : "USD";
    const F = cur[from], T = cur[to];
    const usd = round(rnd(20, 2500), 0);
    const amount = round(usd * F.r, F.decimals);
    const r = rule(a, type);
    let feeUsd = r ? usd * r.percent / 100 + r.fixed_usd : 0;
    if (r?.min_fee_usd != null && feeUsd < r.min_fee_usd) feeUsd = r.min_fee_usd;
    const fee = round(feeUsd * F.r, F.decimals);
    const market = T.r / F.r;
    const rate = type === "exchange" ? market * (1 - rnd(0, 0.004)) : market;
    const net = amount - fee;
    const toAmount = round(net * rate, T.decimals);
    const inUsd = amount / F.r, outUsd = toAmount / T.r, fUsd = fee / F.r, fx = net / F.r - outUsd;
    const hh = String(Math.floor(rnd(7, 19))).padStart(2, "0"), mm = String(Math.floor(rnd(0, 59))).padStart(2, "0");
    count++;
    const txNo = `TX${ds.slice(2).replace(/-/g, "")}-${String(i + 1).padStart(4, "0")}`;
    await c.query(
      `INSERT INTO transactions (tx_no, ref_code, agent_id, tx_type, tx_date, tx_time, from_currency, from_amount, to_currency, rate, market_rate,
         fee_mode, commission_rule_id, commission_percent, commission_amount, commission_usd, net_amount, total_in, to_amount, in_usd, out_usd,
         fx_profit_usd, profit_usd, status, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'deduct',$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,1)`,
      [txNo, "FT" + Math.floor(rnd(1e9, 9e9)), a.id, type, ds, `${hh}:${mm}`, from, amount, to, rate, market, r?.id ?? null, r?.percent ?? 0,
       fee, fUsd, net, amount, toAmount, inUsd, outUsd, fx, fUsd + fx, Math.random() < 0.03 ? "cancelled" : Math.random() < 0.04 ? "pending" : "completed"]);
    await c.query(`INSERT INTO counters(key,value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, ["tx_" + ds.replace(/-/g, ""), i + 1]);
  }
}
console.log(`✅ បានបញ្ចូលប្រតិបត្តិការសាកល្បង ${count}`);
await c.end();
