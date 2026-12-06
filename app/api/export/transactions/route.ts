import { NextRequest } from "next/server";
import { q } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { buildTxWhere } from "@/lib/txfilter";
import { buildXlsx, xlsxResponse, F } from "@/lib/xlsx";
import { dicts } from "@/lib/i18n";
import { getSettings } from "@/lib/data";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  if (!(await getSession())) return new Response("unauthorized", { status: 401 });
  const sp = Object.fromEntries(req.nextUrl.searchParams.entries());
  const t = dicts[req.cookies.get("lang")?.value === "en" ? "en" : "kh"];
  const { where, params } = buildTxWhere(sp);
  const [rows, st] = await Promise.all([
    q<Record<string, unknown>>(
      `SELECT x.tx_no, x.ref_code, x.tx_date, to_char(x.tx_time,'HH24:MI') tx_time, x.tx_type, x.status,
              a.code agent_code, a.full_name agent_name, a.country_code,
              x.from_currency, x.from_amount, x.commission_percent, x.commission_amount, x.fee_mode, x.net_amount, x.total_in,
              x.rate, x.market_rate, x.to_currency, x.to_amount, x.in_usd, x.out_usd, x.commission_usd, x.fx_profit_usd, x.profit_usd,
              x.counterparty_name, x.counterparty_phone, x.note
         FROM transactions x JOIN agents a ON a.id = x.agent_id ${where}
        ORDER BY x.tx_date, x.tx_time, x.id LIMIT 200000`, params),
    getSettings(),
  ]);
  const type: Record<string, string> = { exchange: t.typeExchange, send: t.typeSend, receive: t.typeReceive };
  const status: Record<string, string> = { completed: t.statusCompleted, pending: t.statusPending, cancelled: t.statusCancelled };
  for (const r of rows) { r.tx_type = type[r.tx_type as string]; r.status = status[r.status as string]; r.fee_mode = r.fee_mode === "add" ? t.feeAdd : t.feeDeduct; }
  const buf = await buildXlsx([{
    name: t.transactions,
    title: `${st.company_name || ""} — ${t.transactions}`,
    subtitle: `${sp.from ?? ""} → ${sp.to ?? ""}  ·  ${rows.length} ${t.records}`,
    columns: [
      { header: t.txNo, key: "tx_no", width: 16 }, { header: t.refCode, key: "ref_code", width: 20 },
      { header: t.date, key: "tx_date", width: 12 }, { header: t.time, key: "tx_time", width: 8 },
      { header: t.txType, key: "tx_type", width: 14 }, { header: t.status, key: "status", width: 12 },
      { header: t.agentCode, key: "agent_code", width: 11 }, { header: t.agent, key: "agent_name", width: 24 }, { header: t.country, key: "country_code", width: 8 },
      { header: t.fromCurrency, key: "from_currency", width: 9 }, { header: t.amount, key: "from_amount", width: 15, fmt: F.money },
      { header: "%", key: "commission_percent", width: 7, fmt: F.pct }, { header: t.commission, key: "commission_amount", width: 13, fmt: F.money },
      { header: t.feeMode, key: "fee_mode", width: 16 }, { header: t.netAmount, key: "net_amount", width: 15, fmt: F.money },
      { header: t.totalIn, key: "total_in", width: 15, fmt: F.money }, { header: t.rate, key: "rate", width: 12, fmt: F.rate },
      { header: t.marketRate, key: "market_rate", width: 12, fmt: F.rate }, { header: t.toCurrency, key: "to_currency", width: 9 },
      { header: t.toAmount, key: "to_amount", width: 16, fmt: F.money }, { header: `${t.cashIn} USD`, key: "in_usd", width: 13, fmt: F.usd },
      { header: `${t.cashOut} USD`, key: "out_usd", width: 13, fmt: F.usd }, { header: `${t.commission} USD`, key: "commission_usd", width: 12, fmt: F.usd },
      { header: t.fxProfit, key: "fx_profit_usd", width: 12, fmt: F.usd }, { header: t.profit, key: "profit_usd", width: 12, fmt: F.usd },
      { header: t.counterparty, key: "counterparty_name", width: 20 }, { header: t.counterpartyPhone, key: "counterparty_phone", width: 14 },
      { header: t.note, key: "note", width: 24 },
    ],
    rows,
  }]);
  return xlsxResponse(buf, `transactions_${sp.from ?? "all"}_${sp.to ?? ""}.xlsx`);
}
