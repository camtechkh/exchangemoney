// ម៉ាស៊ីនគណនាកម្រៃជើងសារ — ប្រើទាំងនៅលើ Browser (គណនាភ្លាមៗ) និង Server (ផ្ទៀងផ្ទាត់មុនរក្សាទុក)

export type TxType = "exchange" | "send" | "receive";
export type FeeMode = "deduct" | "add";

export type Rule = {
  id: number;
  name: string;
  scope: "default" | "region" | "country" | "agent";
  region: string | null;
  country_code: string | null;
  agent_id: number | null;
  tx_type: TxType | null;
  percent: number;
  fixed_usd: number;
  min_fee_usd: number | null;
  max_fee_usd: number | null;
  amount_from_usd: number | null;
  amount_to_usd: number | null;
  active: boolean;
};

export type Cur = { code: string; rate_per_usd: number; decimals: number };
export type AgentCtx = { id: number; country_code: string | null; region: string | null };

const SCOPE_WEIGHT = { agent: 4, country: 3, region: 2, default: 1 } as const;

export function round(n: number, d: number) {
  if (!isFinite(n)) return 0;
  const f = Math.pow(10, d);
  return Math.round((n + Number.EPSILON) * f) / f;
}

export function marketRate(from: Cur, to: Cur) {
  return to.rate_per_usd / from.rate_per_usd;
}

export function findRule(rules: Rule[], agent: AgentCtx | null, txType: TxType, amountUsd: number): Rule | null {
  let best: Rule | null = null;
  let bestScore = -1;
  for (const r of rules) {
    if (!r.active) continue;
    if (r.tx_type && r.tx_type !== txType) continue;
    if (r.amount_from_usd != null && amountUsd < r.amount_from_usd) continue;
    if (r.amount_to_usd != null && amountUsd > r.amount_to_usd) continue;
    if (r.scope === "agent" && (!agent || r.agent_id !== agent.id)) continue;
    if (r.scope === "country" && (!agent || !agent.country_code || r.country_code !== agent.country_code)) continue;
    if (r.scope === "region" && (!agent || !agent.region || (r.region || "").toLowerCase() !== agent.region.toLowerCase())) continue;
    const score =
      SCOPE_WEIGHT[r.scope] * 100 + (r.tx_type ? 10 : 0) + (r.amount_from_usd != null || r.amount_to_usd != null ? 5 : 0);
    if (score > bestScore || (score === bestScore && best && r.id < best.id)) {
      best = r;
      bestScore = score;
    }
  }
  return best;
}

/** កម្រៃជា USD សម្រាប់ចំនួនទឹកប្រាក់ (USD) */
export function feeUsdFor(rule: Rule | null, amountUsd: number) {
  if (!rule) return 0;
  let fee = (amountUsd * rule.percent) / 100 + (rule.fixed_usd || 0);
  if (rule.min_fee_usd != null && fee < rule.min_fee_usd) fee = rule.min_fee_usd;
  if (rule.max_fee_usd != null && fee > rule.max_fee_usd) fee = rule.max_fee_usd;
  return fee;
}

export type CalcInput = {
  rules: Rule[];
  agent: AgentCtx | null;
  txType: TxType;
  from: Cur;
  to: Cur;
  amount: number;
  rate?: number | null; // បើទទេ ប្រើអត្រាទីផ្សារ
  feeMode: FeeMode;
  feeOverride?: number | null; // កម្រៃកែដោយដៃ (ជា from currency)
};

export type CalcResult = {
  rule: Rule | null;
  percent: number;
  rate: number;
  marketRate: number;
  fee: number;
  feeUsd: number;
  net: number;
  totalIn: number;
  toAmount: number;
  inUsd: number;
  outUsd: number;
  fxProfitUsd: number;
  profitUsd: number;
};

export function calculate(i: CalcInput): CalcResult {
  const mRate = marketRate(i.from, i.to);
  const rate = i.rate && i.rate > 0 ? i.rate : mRate;
  const amount = Math.max(0, i.amount || 0);
  const amountUsd = amount / i.from.rate_per_usd;
  const rule = findRule(i.rules, i.agent, i.txType, amountUsd);

  let fee: number;
  if (i.feeOverride != null && i.feeOverride >= 0) fee = i.feeOverride;
  else fee = feeUsdFor(rule, amountUsd) * i.from.rate_per_usd;
  fee = round(fee, i.from.decimals);
  if (i.feeMode === "deduct" && fee > amount) fee = amount;

  const net = round(i.feeMode === "deduct" ? amount - fee : amount, 4);
  const totalIn = round(i.feeMode === "deduct" ? amount : amount + fee, 4);
  const toAmount = round(net * rate, i.to.decimals);

  const inUsd = round(totalIn / i.from.rate_per_usd, 4);
  const outUsd = round(toAmount / i.to.rate_per_usd, 4);
  const feeUsd = round(fee / i.from.rate_per_usd, 4);
  const fxProfitUsd = round(net / i.from.rate_per_usd - toAmount / i.to.rate_per_usd, 4);
  const profitUsd = round(feeUsd + fxProfitUsd, 4);

  return {
    rule,
    percent: i.feeOverride != null && i.feeOverride >= 0 ? (amount ? round((fee / amount) * 100, 4) : 0) : rule?.percent ?? 0,
    rate,
    marketRate: mRate,
    fee,
    feeUsd,
    net,
    totalIn,
    toAmount,
    inUsd,
    outUsd,
    fxProfitUsd,
    profitUsd,
  };
}

/** គណនាបញ្ច្រាស: ចង់ឲ្យអ្នកទទួលបាន toAmount → ត្រូវការចំនួនលុយដើមប៉ុន្មាន */
export function reverseAmount(i: Omit<CalcInput, "amount">, toAmount: number): number {
  const rate = i.rate && i.rate > 0 ? i.rate : marketRate(i.from, i.to);
  const net = toAmount / rate;
  if (i.feeMode === "add") return round(net, i.from.decimals);
  let amount = net;
  for (let k = 0; k < 30; k++) {
    const amountUsd = amount / i.from.rate_per_usd;
    const fee =
      i.feeOverride != null && i.feeOverride >= 0
        ? i.feeOverride
        : feeUsdFor(findRule(i.rules, i.agent, i.txType, amountUsd), amountUsd) * i.from.rate_per_usd;
    const next = net + fee;
    if (Math.abs(next - amount) < 1e-7) break;
    amount = next;
  }
  return round(amount, i.from.decimals);
}
