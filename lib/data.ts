import "server-only";
import { q } from "./db";
import type { Rule } from "./commission";

export type Currency = {
  code: string; name_kh: string; name_en: string; symbol: string;
  rate_per_usd: number; decimals: number; active: boolean; sort_order: number; updated_at: string;
};
export type Country = { code: string; name_kh: string; name_en: string; region: string; currency_code: string | null; active: boolean };
export type AgentLite = {
  id: number; code: string; full_name: string; phone: string; kind: string; scope: string;
  country_code: string | null; region: string | null; active: boolean;
};

export async function getCurrencies(activeOnly = false) {
  return q<Currency>(
    `SELECT * FROM currencies ${activeOnly ? "WHERE active" : ""} ORDER BY sort_order, code`
  );
}

export async function getCountries(activeOnly = false) {
  return q<Country>(`SELECT * FROM countries ${activeOnly ? "WHERE active" : ""} ORDER BY name_en`);
}

export async function getRegions() {
  const rows = await q<{ region: string }>(
    `SELECT DISTINCT region FROM countries WHERE region <> '' ORDER BY region`
  );
  return rows.map((r) => r.region);
}

export async function getRules(activeOnly = false) {
  return q<Rule>(
    `SELECT id, name, scope, region, country_code, agent_id, tx_type, percent, fixed_usd,
            min_fee_usd, max_fee_usd, amount_from_usd, amount_to_usd, active
       FROM commission_rules ${activeOnly ? "WHERE active" : ""} ORDER BY id`
  );
}

export async function getAgentsLite(activeOnly = true) {
  return q<AgentLite>(
    `SELECT a.id, a.code, a.full_name, a.phone, a.kind, a.scope, a.country_code, c.region, a.active
       FROM agents a LEFT JOIN countries c ON c.code = a.country_code
      ${activeOnly ? "WHERE a.active" : ""}
      ORDER BY a.full_name`
  );
}

export async function getSettings(): Promise<Record<string, string>> {
  const rows = await q<{ key: string; value: string }>(`SELECT key, value FROM settings`);
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export async function getMe(uid: number) {
  const r = await q<{ name: string; phone: string }>(
    "SELECT COALESCE(NULLIF(full_name,''), username) AS name, COALESCE(phone,'') AS phone FROM users WHERE id = $1", [uid]);
  return r[0] ?? { name: "", phone: "" };
}

export function companyOf(st: Record<string, string>) {
  return { name: st.company_name, nameEn: st.company_name_en, phone: st.company_phone, address: st.company_address };
}
