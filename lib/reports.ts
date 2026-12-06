import "server-only";
import { q } from "./db";
import { buildTxWhere, type TxFilter } from "./txfilter";
import { addDays, daysBetween, isDate, monthStart, todayStr } from "./format";

export type Group = "day" | "week" | "month";

export function normalize(sp: TxFilter) {
  const today = todayStr();
  const from = isDate(sp.from) ? sp.from : monthStart(today);
  const to = isDate(sp.to) ? sp.to : today;
  const group: Group = sp.group === "month" ? "month" : sp.group === "week" ? "week" : "day";
  return { ...sp, from, to, group };
}

/** CTE ដែលត្រងប្រតិបត្តិការ (មិនរាប់ cancelled) */
function filtered(sp: TxFilter) {
  const { where, params } = buildTxWhere({ ...sp, status: undefined });
  const w = where ? `${where} AND x.status <> 'cancelled'` : `WHERE x.status <> 'cancelled'`;
  const st = sp.status && sp.status !== "cancelled" ? ` AND x.status = '${sp.status === "pending" ? "pending" : "completed"}'` : "";
  return {
    cte: `WITH f AS (SELECT x.*, a.full_name agent_name, a.code agent_code, a.country_code
                       FROM transactions x JOIN agents a ON a.id = x.agent_id ${w}${st})`,
    params,
  };
}

const AGG = `count(f.id)::int n, COALESCE(sum(f.in_usd),0) in_usd, COALESCE(sum(f.out_usd),0) out_usd,
  COALESCE(sum(f.commission_usd),0) commission, COALESCE(sum(f.fx_profit_usd),0) fx, COALESCE(sum(f.profit_usd),0) profit`;

export type PeriodRow = { p: string; n: number; in_usd: number; out_usd: number; commission: number; fx: number; profit: number };

export async function byPeriod(sp: ReturnType<typeof normalize>): Promise<PeriodRow[]> {
  const { cte, params } = filtered(sp);
  const unit = sp.group;
  const fmt = unit === "month" ? "YYYY-MM" : "YYYY-MM-DD";
  params.push(sp.from, sp.to);
  const a = params.length - 1, b = params.length;
  return q<PeriodRow>(
    `${cte}
     SELECT to_char(g.d, '${fmt}') p, ${AGG}
       FROM generate_series(date_trunc('${unit}', $${a}::date), $${b}::date, '1 ${unit}') g(d)
       LEFT JOIN f ON date_trunc('${unit}', f.tx_date) = g.d
      GROUP BY g.d ORDER BY g.d`,
    params
  );
}

export type CurRow = { cur: string; cin: number; cout: number; in_usd: number; out_usd: number; n_in: number; n_out: number };
export async function byCurrency(sp: ReturnType<typeof normalize>): Promise<CurRow[]> {
  const { cte, params } = filtered(sp);
  return q<CurRow>(
    `${cte}
     SELECT cur, sum(cin) cin, sum(cout) cout, sum(in_usd) in_usd, sum(out_usd) out_usd, sum(n_in)::int n_in, sum(n_out)::int n_out FROM (
       SELECT from_currency cur, sum(total_in) cin, 0 cout, sum(in_usd) in_usd, 0 out_usd, count(*) n_in, 0 n_out FROM f GROUP BY 1
       UNION ALL
       SELECT to_currency, 0, sum(to_amount), 0, sum(out_usd), 0, count(*) FROM f GROUP BY 1
     ) s GROUP BY cur ORDER BY sum(in_usd) + sum(out_usd) DESC`,
    params
  );
}

export type TypeRow = { tx_type: string } & Omit<PeriodRow, "p">;
export async function byType(sp: ReturnType<typeof normalize>): Promise<TypeRow[]> {
  const { cte, params } = filtered(sp);
  return q<TypeRow>(`${cte} SELECT f.tx_type, ${AGG} FROM f GROUP BY f.tx_type ORDER BY profit DESC`, params);
}

export type AgentRow = { id: number; code: string; name: string; country_code: string | null } & Omit<PeriodRow, "p">;
export async function byAgent(sp: ReturnType<typeof normalize>): Promise<AgentRow[]> {
  const { cte, params } = filtered(sp);
  return q<AgentRow>(
    `${cte} SELECT f.agent_id id, f.agent_code code, f.agent_name name, f.country_code, ${AGG}
              FROM f GROUP BY f.agent_id, f.agent_code, f.agent_name, f.country_code ORDER BY profit DESC`,
    params
  );
}

export type CountryRow = { code: string | null; name_kh: string | null; name_en: string | null; region: string | null } & Omit<PeriodRow, "p">;
export async function byCountry(sp: ReturnType<typeof normalize>): Promise<CountryRow[]> {
  const { cte, params } = filtered(sp);
  return q<CountryRow>(
    `${cte} SELECT c.code, c.name_kh, c.name_en, c.region, ${AGG}
              FROM f LEFT JOIN countries c ON c.code = f.country_code
             GROUP BY c.code, c.name_kh, c.name_en, c.region ORDER BY profit DESC`,
    params
  );
}

export async function totals(sp: TxFilter) {
  const { cte, params } = filtered(sp);
  const r = await q<Omit<PeriodRow, "p">>(`${cte} SELECT ${AGG} FROM f`, params);
  return r[0];
}

/** ប្រៀបធៀបរយៈពេលបច្ចុប្បន្ន និងរយៈពេលមុន (ប្រវែងស្មើគ្នា) */
export async function growth(sp: ReturnType<typeof normalize>) {
  const len = daysBetween(sp.from, sp.to) + 1;
  const pFrom = addDays(sp.from, -len);
  const pTo = addDays(sp.from, -1);
  const [cur, prev, curDaily, prevDaily, months] = await Promise.all([
    totals(sp),
    totals({ ...sp, from: pFrom, to: pTo }),
    byPeriod({ ...sp, group: "day" }),
    byPeriod({ ...sp, from: pFrom, to: pTo, group: "day" }),
    byPeriod({ ...sp, from: monthStart(addDays(sp.to, -365)), to: sp.to, group: "month" }),
  ]);
  const aligned = curDaily.map((r, i) => ({
    i: i + 1, p: r.p, cur_in: r.in_usd, prev_in: prevDaily[i]?.in_usd ?? 0, cur_profit: r.profit, prev_profit: prevDaily[i]?.profit ?? 0,
  }));
  return { cur, prev, pFrom, pTo, aligned, months };
}
