import { NextRequest } from "next/server";
import { q } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { buildTxWhere } from "@/lib/txfilter";
import { csvEscape } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await getSession())) return new Response("unauthorized", { status: 401 });
  const sp = Object.fromEntries(req.nextUrl.searchParams.entries());
  const { where, params } = buildTxWhere(sp);
  const rows = await q<Record<string, unknown>>(
    `SELECT x.tx_no, x.ref_code, x.tx_date, to_char(x.tx_time,'HH24:MI') tx_time, x.tx_type, x.status,
            a.code agent_code, a.full_name agent_name, a.country_code,
            x.from_currency, x.from_amount, x.commission_percent, x.commission_amount, x.fee_mode, x.net_amount, x.total_in,
            x.rate, x.market_rate, x.to_currency, x.to_amount, x.in_usd, x.out_usd, x.commission_usd, x.fx_profit_usd, x.profit_usd,
            x.counterparty_name, x.counterparty_phone, x.note
       FROM transactions x JOIN agents a ON a.id = x.agent_id ${where}
      ORDER BY x.tx_date, x.tx_time, x.id LIMIT 100000`, params);
  const cols = rows.length ? Object.keys(rows[0]) : ["tx_no"];
  const body = "﻿" + [cols.join(","), ...rows.map((r) => cols.map((c) => csvEscape(r[c])).join(","))].join("\r\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="transactions_${sp.from ?? ""}_${sp.to ?? ""}.csv"`,
    },
  });
}
