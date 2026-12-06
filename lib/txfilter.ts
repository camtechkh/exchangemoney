import { isDate } from "./format";

export type TxFilter = Record<string, string | undefined>;

export function buildTxWhere(sp: TxFilter) {
  const where: string[] = [];
  const params: unknown[] = [];
  const add = (sql: string, v: unknown) => { params.push(v); where.push(sql.replace("?", `$${params.length}`)); };
  if (sp.q) {
    params.push(`%${sp.q.toLowerCase()}%`);
    const p = `$${params.length}`;
    where.push(`(lower(x.tx_no) LIKE ${p} OR lower(x.ref_code) LIKE ${p} OR lower(a.full_name) LIKE ${p} OR lower(a.code) LIKE ${p}
               OR lower(x.counterparty_name) LIKE ${p} OR x.counterparty_phone LIKE ${p} OR a.phone LIKE ${p} OR lower(x.note) LIKE ${p})`);
  }
  if (isDate(sp.from)) add("x.tx_date >= ?", sp.from);
  if (isDate(sp.to)) add("x.tx_date <= ?", sp.to);
  if (sp.type) add("x.tx_type = ?", sp.type);
  if (sp.status) add("x.status = ?", sp.status);
  if (sp.cur) { params.push(sp.cur); where.push(`(x.from_currency = $${params.length} OR x.to_currency = $${params.length})`); }
  if (sp.agent) add("x.agent_id = ?", Number(sp.agent) || 0);
  if (sp.country) add("a.country_code = ?", sp.country);
  return { where: where.length ? "WHERE " + where.join(" AND ") : "", params };
}
