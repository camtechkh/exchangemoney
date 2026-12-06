import Link from "next/link";
import { DataTable } from "@/components/DataTable";
import { q } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { todayStr, addDays, monthStart, fmtUsd, fmtNum, fmtMoney, pct } from "@/lib/format";
import { Stat, Empty } from "@/components/ui";
import { TxTable, TX_SELECT, type TxRow } from "@/components/TxTable";
import { LineSeries, BarSeries } from "@/components/Charts";
import { COLORS } from "@/lib/colors";

type Sum = { n: number; in_usd: number; out_usd: number; profit: number };
const SUM = `count(*)::int n, COALESCE(sum(in_usd),0) in_usd, COALESCE(sum(out_usd),0) out_usd, COALESCE(sum(profit_usd),0) profit`;

export default async function Dashboard() {
  const { t } = await getT();
  const today = todayStr();
  const yest = addDays(today, -1);
  const ms = monthStart(today);
  const lms = monthStart(addDays(ms, -1));
  const dayOfMonth = Number(today.slice(8, 10));
  const lmSameDay = addDays(lms, dayOfMonth - 1) < ms ? addDays(lms, dayOfMonth - 1) : addDays(ms, -1);
  const from30 = addDays(today, -29);

  const [kp, trend, byCur, recent, top] = await Promise.all([
    q<Sum & { k: string }>(
      `SELECT 'today' k, ${SUM} FROM transactions WHERE status <> 'cancelled' AND tx_date = $1
       UNION ALL SELECT 'yest', ${SUM} FROM transactions WHERE status <> 'cancelled' AND tx_date = $2
       UNION ALL SELECT 'month', ${SUM} FROM transactions WHERE status <> 'cancelled' AND tx_date BETWEEN $3 AND $1
       UNION ALL SELECT 'lmonth', ${SUM} FROM transactions WHERE status <> 'cancelled' AND tx_date BETWEEN $4 AND $5`,
      [today, yest, ms, lms, lmSameDay]),
    q<{ d: string; in_usd: number; out_usd: number; profit: number; n: number }>(
      `SELECT to_char(g.d,'YYYY-MM-DD') d, COALESCE(sum(x.in_usd),0) in_usd, COALESCE(sum(x.out_usd),0) out_usd,
              COALESCE(sum(x.profit_usd),0) profit, count(x.id)::int n
         FROM generate_series($1::date, $2::date, '1 day') g(d)
         LEFT JOIN transactions x ON x.tx_date = g.d AND x.status <> 'cancelled'
        GROUP BY g.d ORDER BY g.d`, [from30, today]),
    q<{ cur: string; cin: number; cout: number }>(
      `SELECT cur, sum(cin) cin, sum(cout) cout FROM (
         SELECT from_currency cur, sum(total_in) cin, 0 cout FROM transactions WHERE status <> 'cancelled' AND tx_date = $1 GROUP BY 1
         UNION ALL
         SELECT to_currency, 0, sum(to_amount) FROM transactions WHERE status <> 'cancelled' AND tx_date = $1 GROUP BY 1
       ) s GROUP BY cur ORDER BY cur`, [today]),
    q<TxRow>(`${TX_SELECT} ORDER BY x.created_at DESC LIMIT 8`),
    q<{ id: number; full_name: string; code: string; n: number; volume: number; profit: number }>(
      `SELECT a.id, a.full_name, a.code, count(*)::int n, sum(x.in_usd) volume, sum(x.profit_usd) profit
         FROM transactions x JOIN agents a ON a.id = x.agent_id
        WHERE x.status <> 'cancelled' AND x.tx_date BETWEEN $1 AND $2
        GROUP BY a.id ORDER BY profit DESC LIMIT 6`, [ms, today]),
  ]);
  const K = Object.fromEntries(kp.map((r) => [r.k, r])) as Record<string, Sum>;
  const maxProfit = Math.max(1, ...top.map((r) => r.profit));

  return (
    <>
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h1 className="text-lg font-bold lg:text-xl">{t.dashboard}</h1>
          <p className="text-sm text-ink-2">{today}</p>
        </div>
        <Link href="/transactions/new" className="btn-primary no-print hidden sm:inline-flex">+ {t.newTransaction}</Link>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Link href={`/transactions?from=${today}&to=${today}`} className="block transition hover:opacity-80"><Stat label={`${t.todayTx} ▾`} value={fmtNum(K.today.n, 0)} delta={pct(K.today.n, K.yest.n)} deltaLabel={t.vsYesterday} /></Link>
        <Stat label={t.todayIn} value={fmtUsd(K.today.in_usd)} tone="in" delta={pct(K.today.in_usd, K.yest.in_usd)} deltaLabel={t.vsYesterday} />
        <Stat label={t.todayOut} value={fmtUsd(K.today.out_usd)} tone="out" delta={pct(K.today.out_usd, K.yest.out_usd)} deltaLabel={t.vsYesterday} />
        <Stat label={t.todayProfit} value={fmtUsd(K.today.profit)} tone="profit" delta={pct(K.today.profit, K.yest.profit)} deltaLabel={t.vsYesterday} />
        <div className="col-span-2 lg:col-span-1">
          <Stat label={t.monthProfit} value={fmtUsd(K.month.profit)} tone="profit" sub={`${fmtNum(K.month.n, 0)} ${t.transactions}`}
            delta={pct(K.month.profit, K.lmonth.profit)} deltaLabel={t.vsLastMonth} />
        </div>
      </div>

      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <div className="card p-4">
          <h2 className="mb-2 text-sm font-semibold">{t.last30Trend} — {t.cashIn} / {t.cashOut} (USD)</h2>
          <LineSeries data={trend} xKey="d" series={[
            { key: "in_usd", label: t.cashIn, color: COLORS.in },
            { key: "out_usd", label: t.cashOut, color: COLORS.out },
          ]} />
        </div>
        <div className="card p-4">
          <h2 className="mb-2 text-sm font-semibold">{t.last30Trend} — {t.profit} (USD)</h2>
          <BarSeries data={trend} xKey="d" series={[{ key: "profit", label: t.profit, color: COLORS.profit }]} />
        </div>
      </div>

      <div className="mb-4 grid gap-4 lg:grid-cols-3">
        <div className="card overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between border-b border-line p-3">
            <h2 className="text-sm font-semibold">{t.recentTx}</h2>
            <Link href="/transactions" className="text-xs text-brand-600 hover:underline">{t.transactions} →</Link>
          </div>
          <DataTable title={t.recentTx}><TxTable rows={recent} t={t} /></DataTable>
        </div>
        <div className="space-y-4">
          <div className="card overflow-hidden">
            <h2 className="border-b border-line p-3 text-sm font-semibold">{t.today} — {t.byCurrency}</h2>
            {byCur.length === 0 ? <Empty text={t.noData} /> : (
              <DataTable title={`${t.today} — ${t.byCurrency}`} subtitle={today}><div className="overflow-x-auto"><table className="w-full">
                <thead><tr><th className="th">{t.currency}</th><th className="th text-right">{t.cashIn}</th><th className="th text-right">{t.cashOut}</th><th className="th text-right">{t.net}</th></tr></thead>
                <tbody>{byCur.map((r) => (
                  <tr key={r.cur}>
                    <td className="td font-mono font-semibold">{r.cur}</td>
                    <td className="td num text-right text-in">{fmtMoney(r.cin, r.cur).replace(` ${r.cur}`, "")}</td>
                    <td className="td num text-right text-out">{fmtMoney(r.cout, r.cur).replace(` ${r.cur}`, "")}</td>
                    <td className={`td num text-right font-medium ${r.cin - r.cout < 0 ? "text-red-600" : ""}`}>{fmtMoney(r.cin - r.cout, r.cur).replace(` ${r.cur}`, "")}</td>
                  </tr>))}
                </tbody>
              </table></div></DataTable>
            )}
          </div>
          <div className="card p-3">
            <h2 className="mb-2 text-sm font-semibold">{t.topAgents}</h2>
            {top.length === 0 ? <Empty text={t.noData} /> : (
              <ul className="space-y-2.5">
                {top.map((a) => (
                  <li key={a.id}>
                    <div className="flex justify-between gap-2 text-sm">
                      <Link href={`/agents/${a.id}`} className="truncate hover:underline">{a.full_name}</Link>
                      <span className="num font-semibold">{fmtUsd(a.profit)}</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-surface"><div className="h-1.5 rounded-full" style={{ width: `${(a.profit / maxProfit) * 100}%`, background: COLORS.profit }} /></div>
                    <div className="num mt-0.5 text-xs text-ink-2">{a.n} {t.transactions} · {fmtUsd(a.volume)}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
