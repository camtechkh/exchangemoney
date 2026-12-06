import { q } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { buildXlsx, xlsxResponse, F, type Sheet } from "@/lib/xlsx";
import { todayStr } from "@/lib/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const cols = (rows: Record<string, unknown>[], fmts: Record<string, string> = {}) =>
  (rows[0] ? Object.keys(rows[0]) : ["id"]).map((k) => ({ header: k, key: k, width: Math.max(10, Math.min(36, k.length + 4)), fmt: fmts[k] }));

/** បម្រុងទុកទិន្នន័យទាំងអស់ជា Excel (សន្លឹកមួយក្នុងមួយតារាង) */
export async function GET() {
  const s = await getSession();
  if (!s || s.role !== "admin") return new Response("forbidden", { status: 403 });
  const [tx, agents, rules, cur, countries, users, settings] = await Promise.all([
    q<Record<string, unknown>>(`SELECT x.id, x.tx_no, x.ref_code, x.tx_date, to_char(x.tx_time,'HH24:MI') tx_time, x.tx_type, x.status,
        x.agent_id, a.code agent_code, a.full_name agent_name, x.from_currency, x.from_amount, x.to_currency, x.rate, x.market_rate, x.fee_mode,
        x.commission_rule_id, x.commission_percent, x.commission_amount, x.commission_usd, x.net_amount, x.total_in, x.to_amount,
        x.in_usd, x.out_usd, x.fx_profit_usd, x.profit_usd, x.counterparty_name, x.counterparty_phone, x.note, x.created_by,
        to_char(x.created_at AT TIME ZONE 'Asia/Phnom_Penh','YYYY-MM-DD HH24:MI:SS') created_at
        FROM transactions x JOIN agents a ON a.id = x.agent_id ORDER BY x.id`),
    q<Record<string, unknown>>(`SELECT id, code, kind, scope, full_name, gender, phone, phone2, email, id_type, id_number, address, city,
        country_code, bank_name, bank_account, note, active, to_char(created_at,'YYYY-MM-DD HH24:MI') created_at FROM agents ORDER BY id`),
    q<Record<string, unknown>>(`SELECT id, name, scope, region, country_code, agent_id, tx_type, percent, fixed_usd, min_fee_usd, max_fee_usd,
        amount_from_usd, amount_to_usd, active, note FROM commission_rules ORDER BY id`),
    q<Record<string, unknown>>(`SELECT code, name_kh, name_en, symbol, rate_per_usd, decimals, active, rate_locked, rate_source, sort_order,
        to_char(updated_at,'YYYY-MM-DD HH24:MI') updated_at FROM currencies ORDER BY active DESC, sort_order`),
    q<Record<string, unknown>>(`SELECT code, name_kh, name_en, region, currency_code, active FROM countries ORDER BY code`),
    q<Record<string, unknown>>(`SELECT id, username, full_name, role, active, to_char(created_at,'YYYY-MM-DD') created_at FROM users ORDER BY id`),
    q<Record<string, unknown>>(`SELECT key, value FROM settings ORDER BY key`),
  ]);
  const money = { from_amount: F.money, to_amount: F.money, commission_amount: F.money, net_amount: F.money, total_in: F.money,
    in_usd: F.usd, out_usd: F.usd, commission_usd: F.usd, fx_profit_usd: F.usd, profit_usd: F.usd, rate: F.rate, market_rate: F.rate };
  const day = todayStr();
  const sheets: Sheet[] = [
    { name: "transactions", title: `MoneyX Backup — transactions (${tx.length})`, subtitle: day, columns: cols(tx, money), rows: tx },
    { name: "agents", title: `agents (${agents.length})`, subtitle: day, columns: cols(agents), rows: agents },
    { name: "commission_rules", columns: cols(rules), rows: rules },
    { name: "currencies", columns: cols(cur, { rate_per_usd: F.rate }), rows: cur },
    { name: "countries", columns: cols(countries), rows: countries },
    { name: "users", columns: cols(users), rows: users },
    { name: "settings", columns: cols(settings), rows: settings },
  ];
  const buf = await buildXlsx(sheets);
  return xlsxResponse(buf, `MoneyX_backup_${day}.xlsx`);
}
