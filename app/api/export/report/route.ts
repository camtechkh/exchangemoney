import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { normalize, byPeriod, byCurrency, byAgent, byCountry, growth } from "@/lib/reports";
import { csvEscape } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await getSession())) return new Response("unauthorized", { status: 401 });
  const raw = Object.fromEntries(req.nextUrl.searchParams.entries());
  const sp = normalize(raw);
  const tab = raw.tab || "daily";
  let rows: Record<string, unknown>[];
  if (tab === "cash") rows = await byCurrency(sp);
  else if (tab === "agents") rows = await byAgent(sp);
  else if (tab === "country") rows = await byCountry(sp);
  else if (tab === "growth") rows = (await growth(sp)).months;
  else rows = (await byPeriod(sp)).map((r) => ({ ...r, net: r.in_usd - r.out_usd }));
  const cols = rows.length ? Object.keys(rows[0]) : ["p"];
  const body = "﻿" + [cols.join(","), ...rows.map((r) => cols.map((c) => csvEscape(r[c])).join(","))].join("\r\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="report_${tab}_${sp.from}_${sp.to}.csv"`,
    },
  });
}
