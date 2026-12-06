import Link from "next/link";
import { getT } from "@/lib/i18n-server";
import { getAgentsLite, getCountries, getCurrencies } from "@/lib/data";
import { normalize, byPeriod, byCurrency, byType, byAgent, byCountry, totals, growth, type PeriodRow } from "@/lib/reports";
import { fmtUsd, fmtNum, fmtMoney, pct } from "@/lib/format";
import { PageHeader, Stat, Empty, Delta } from "@/components/ui";
import { DateRange } from "@/components/DateRange";
import { PrintButton } from "@/components/PrintButton";
import { LineSeries, BarSeries } from "@/components/Charts";
import { COLORS } from "@/lib/colors";
import type { Dict } from "@/lib/i18n";
import { DataTable } from "@/components/DataTable";

const TABS = ["daily", "cash", "profit", "agents", "country", "growth"] as const;
type Tab = (typeof TABS)[number];

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const sp = normalize(raw);
  const tab: Tab = (TABS as readonly string[]).includes(raw.tab || "") ? (raw.tab as Tab) : "daily";
  const [{ t, lang }, agents, countries, currencies, tot] = await Promise.all([
    getT(), getAgentsLite(false), getCountries(), getCurrencies(), totals(sp),
  ]);
  const tabLabel: Record<Tab, string> = {
    daily: t.reportDaily, cash: t.reportCash, profit: t.reportProfit, agents: t.reportAgents, country: t.reportCountry, growth: t.reportGrowth,
  };
  const keep = (extra: Record<string, string>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...raw, from: sp.from, to: sp.to, group: sp.group, ...extra })) if (v) p.set(k, String(v));
    return p.toString();
  };

  return (
    <>
      <PageHeader title={`${t.reports} — ${tabLabel[tab]}`} subtitle={`${sp.from} → ${sp.to}`}>
        <PrintButton label={t.print} />
      </PageHeader>

      <div className="no-print mb-3 flex gap-1 overflow-x-auto rounded-xl border border-line bg-white p-1">
        {TABS.map((k) => (
          <Link key={k} href={`/reports?${keep({ tab: k })}`}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm ${tab === k ? "bg-brand-500 font-semibold text-white" : "text-ink-2 hover:bg-surface"}`}>
            {tabLabel[k]}
          </Link>
        ))}
      </div>

      <form className="card no-print mb-4 grid gap-2 p-3 lg:grid-cols-4">
        <input type="hidden" name="tab" value={tab} />
        <div className="lg:col-span-2"><DateRange from={sp.from} to={sp.to} /></div>
        <div className="grid grid-cols-2 gap-2 lg:col-span-2">
          <select name="group" defaultValue={sp.group} className="input">
            <option value="day">{t.groupBy}: {t.byDay}</option>
            <option value="week">{t.groupBy}: {t.byWeek}</option>
            <option value="month">{t.groupBy}: {t.byMonth}</option>
          </select>
          <select name="type" defaultValue={raw.type ?? ""} className="input">
            <option value="">{t.txType}: {t.all}</option>
            <option value="exchange">{t.typeExchange}</option>
            <option value="send">{t.typeSend}</option>
            <option value="receive">{t.typeReceive}</option>
          </select>
          <select name="agent" defaultValue={raw.agent ?? ""} className="input">
            <option value="">{t.agentsShort}: {t.all}</option>
            {agents.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.full_name}</option>)}
          </select>
          <select name="country" defaultValue={raw.country ?? ""} className="input">
            <option value="">{t.country}: {t.all}</option>
            {countries.map((c) => <option key={c.code} value={c.code}>{lang === "kh" ? c.name_kh || c.name_en : c.name_en}</option>)}
          </select>
          <select name="cur" defaultValue={raw.cur ?? ""} className="input">
            <option value="">{t.currency}: {t.all}</option>
            {currencies.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
          </select>
          <button className="btn-primary">{t.apply}</button>
        </div>
      </form>

      {tab !== "growth" && (
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Stat label={t.count} value={fmtNum(tot.n, 0)} />
          <Stat label={t.cashIn} value={fmtUsd(tot.in_usd)} tone="in" />
          <Stat label={t.cashOut} value={fmtUsd(tot.out_usd)} tone="out" />
          <Stat label={t.commission} value={fmtUsd(tot.commission)} sub={`${t.fxProfit}: ${fmtUsd(tot.fx)}`} />
          <div className="col-span-2 lg:col-span-1">
            <Stat label={t.profit} value={fmtUsd(tot.profit)} tone="profit" sub={`${t.profitMargin}: ${tot.in_usd ? fmtNum((tot.profit / tot.in_usd) * 100, 2) : "0.00"}%`} />
          </div>
        </div>
      )}

      {tab === "daily" && <DailyTab sp={sp} t={t} />}
      {tab === "cash" && <CashTab sp={sp} t={t} />}
      {tab === "profit" && <ProfitTab sp={sp} t={t} />}
      {tab === "agents" && <AgentsTab sp={sp} t={t} total={tot.profit} />}
      {tab === "country" && <CountryTab sp={sp} t={t} lang={lang} total={tot.profit} />}
      {tab === "growth" && <GrowthTab sp={sp} t={t} />}
    </>
  );
}

type SP = ReturnType<typeof normalize>;

function PeriodTable({ rows, t, totalRow, title, sub }: { rows: PeriodRow[]; t: Dict; totalRow?: boolean; title: string; sub: string }) {
  const s = rows.reduce((a, r) => ({ n: a.n + r.n, in_usd: a.in_usd + r.in_usd, out_usd: a.out_usd + r.out_usd, commission: a.commission + r.commission, fx: a.fx + r.fx, profit: a.profit + r.profit }),
    { n: 0, in_usd: 0, out_usd: 0, commission: 0, fx: 0, profit: 0 });
  return (
    <DataTable title={title} subtitle={sub}><div className="overflow-x-auto">
      <table className="w-full">
        <thead><tr>
          <th className="th">{t.date}</th><th className="th text-right">{t.count}</th><th className="th text-right">{t.cashIn}</th>
          <th className="th text-right">{t.cashOut}</th><th className="th text-right">{t.net}</th><th className="th text-right">{t.commission}</th>
          <th className="th text-right">{t.fxProfit}</th><th className="th text-right">{t.profit}</th><th className="th text-right">{t.avgPerTx}</th>
        </tr></thead>
        <tbody>
          {[...rows].reverse().map((r) => (
            <tr key={r.p} className={r.n ? "hover:bg-surface" : "text-ink-2/70"}>
              <td className="td font-medium">{r.p}</td>
              <td className="td num text-right">{r.n}</td>
              <td className="td num text-right">{fmtUsd(r.in_usd)}</td>
              <td className="td num text-right">{fmtUsd(r.out_usd)}</td>
              <td className="td num text-right">{fmtUsd(r.in_usd - r.out_usd)}</td>
              <td className="td num text-right">{fmtUsd(r.commission)}</td>
              <td className="td num text-right">{fmtUsd(r.fx)}</td>
              <td className="td num text-right font-semibold text-brand-600">{fmtUsd(r.profit)}</td>
              <td className="td num text-right text-ink-2">{r.n ? fmtUsd(r.profit / r.n) : "—"}</td>
            </tr>
          ))}
        </tbody>
        {totalRow && (
          <tfoot><tr className="bg-surface font-bold">
            <td className="td">{t.total}</td><td className="td num text-right">{s.n}</td><td className="td num text-right">{fmtUsd(s.in_usd)}</td>
            <td className="td num text-right">{fmtUsd(s.out_usd)}</td><td className="td num text-right">{fmtUsd(s.in_usd - s.out_usd)}</td>
            <td className="td num text-right">{fmtUsd(s.commission)}</td><td className="td num text-right">{fmtUsd(s.fx)}</td>
            <td className="td num text-right text-brand-600">{fmtUsd(s.profit)}</td><td className="td num text-right">{s.n ? fmtUsd(s.profit / s.n) : "—"}</td>
          </tr></tfoot>
        )}
      </table>
    </div></DataTable>
  );
}

async function DailyTab({ sp, t }: { sp: SP; t: Dict }) {
  const rows = await byPeriod(sp);
  return (
    <>
      <div className="card mb-4 p-4">
        <h2 className="mb-2 text-sm font-semibold">{t.cashIn} / {t.cashOut} (USD)</h2>
        <LineSeries data={rows} xKey="p" series={[{ key: "in_usd", label: t.cashIn, color: COLORS.in }, { key: "out_usd", label: t.cashOut, color: COLORS.out }]} />
      </div>
      <div className="card overflow-hidden"><PeriodTable rows={rows} t={t} totalRow title={`${t.reports} — ${t.reportDaily}`} sub={`${sp.from} → ${sp.to}`} /></div>
    </>
  );
}

async function CashTab({ sp, t }: { sp: SP; t: Dict }) {
  const [cur, types] = await Promise.all([byCurrency(sp), byType(sp)]);
  const typeLabel = (x: string) => (x === "exchange" ? t.typeExchange : x === "send" ? t.typeSend : t.typeReceive);
  return (
    <>
      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <div className="card p-4">
          <h2 className="mb-2 text-sm font-semibold">{t.byCurrency} (USD)</h2>
          {cur.length ? <BarSeries data={cur} xKey="cur" series={[{ key: "in_usd", label: t.cashIn, color: COLORS.in }, { key: "out_usd", label: t.cashOut, color: COLORS.out }]} /> : <Empty text={t.noData} />}
        </div>
        <div className="card overflow-hidden">
          <h2 className="border-b border-line p-3 text-sm font-semibold">{t.byType}</h2>
          <DataTable title={`${t.reportCash} — ${t.byType}`} subtitle={`${sp.from} → ${sp.to}`}><table className="w-full">
            <thead><tr><th className="th">{t.txType}</th><th className="th text-right">{t.count}</th><th className="th text-right">{t.cashIn}</th><th className="th text-right">{t.cashOut}</th><th className="th text-right">{t.profit}</th></tr></thead>
            <tbody>{types.map((r) => (
              <tr key={r.tx_type}><td className="td">{typeLabel(r.tx_type)}</td><td className="td num text-right">{r.n}</td>
                <td className="td num text-right">{fmtUsd(r.in_usd)}</td><td className="td num text-right">{fmtUsd(r.out_usd)}</td>
                <td className="td num text-right font-semibold text-brand-600">{fmtUsd(r.profit)}</td></tr>))}
            </tbody>
          </table></DataTable>
          {!types.length && <Empty text={t.noData} />}
        </div>
      </div>
      <div className="card overflow-hidden">
        <h2 className="border-b border-line p-3 text-sm font-semibold">{t.cashIn} / {t.cashOut} — {t.byCurrency}</h2>
        <DataTable title={`${t.cashIn} / ${t.cashOut} — ${t.byCurrency}`} subtitle={`${sp.from} → ${sp.to}`}><div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr>
              <th className="th">{t.currency}</th><th className="th text-right">{t.cashIn}</th><th className="th text-right">{t.cashOut}</th>
              <th className="th text-right">{t.net}</th><th className="th text-right">{t.cashIn} USD</th><th className="th text-right">{t.cashOut} USD</th>
              <th className="th text-right">{t.count} ({t.cashIn}/{t.cashOut})</th>
            </tr></thead>
            <tbody>{cur.map((r) => (
              <tr key={r.cur} className="hover:bg-surface">
                <td className="td font-mono font-semibold">{r.cur}</td>
                <td className="td num text-right text-in">{fmtMoney(r.cin, r.cur)}</td>
                <td className="td num text-right text-out">{fmtMoney(r.cout, r.cur)}</td>
                <td className={`td num text-right font-semibold ${r.cin - r.cout < 0 ? "text-red-600" : ""}`}>{fmtMoney(r.cin - r.cout, r.cur)}</td>
                <td className="td num text-right">{fmtUsd(r.in_usd)}</td>
                <td className="td num text-right">{fmtUsd(r.out_usd)}</td>
                <td className="td num text-right text-ink-2">{r.n_in} / {r.n_out}</td>
              </tr>))}
            </tbody>
          </table>
          {!cur.length && <Empty text={t.noData} />}
        </div></DataTable>
      </div>
    </>
  );
}

async function ProfitTab({ sp, t }: { sp: SP; t: Dict }) {
  const rows = await byPeriod(sp);
  return (
    <>
      <div className="card mb-4 p-4">
        <h2 className="mb-2 text-sm font-semibold">{t.profit} = {t.commission} + {t.fxProfit} (USD)</h2>
        <BarSeries data={rows} xKey="p" series={[
          { key: "commission", label: t.commission, color: COLORS.commission, stack: "p" },
          { key: "fx", label: t.fxProfit, color: COLORS.fx, stack: "p" },
        ]} height={280} />
      </div>
      <div className="card overflow-hidden"><PeriodTable rows={rows} t={t} totalRow title={`${t.reports} — ${t.reportProfit}`} sub={`${sp.from} → ${sp.to}`} /></div>
    </>
  );
}

async function AgentsTab({ sp, t, total }: { sp: SP; t: Dict; total: number }) {
  const rows = await byAgent(sp);
  const top = rows.slice(0, 10).map((r) => ({ ...r, label: r.name.length > 16 ? r.name.slice(0, 15) + "…" : r.name }));
  return (
    <>
      <div className="card mb-4 p-4">
        <h2 className="mb-2 text-sm font-semibold">Top 10 — {t.profit} (USD)</h2>
        {top.length ? <BarSeries data={top} xKey="label" horizontal height={Math.max(160, top.length * 34)} series={[{ key: "profit", label: t.profit, color: COLORS.profit }]} /> : <Empty text={t.noData} />}
      </div>
      <DataTable title={`${t.reports} — ${t.reportAgents}`} subtitle={`${sp.from} → ${sp.to}`} className="card overflow-x-auto">
        <table className="w-full">
          <thead><tr>
            <th className="th">#</th><th className="th">{t.agent}</th><th className="th">{t.country}</th><th className="th text-right">{t.count}</th>
            <th className="th text-right">{t.cashIn}</th><th className="th text-right">{t.cashOut}</th><th className="th text-right">{t.commission}</th>
            <th className="th text-right">{t.profit}</th><th className="th text-right">{t.share}</th>
          </tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={r.id} className="hover:bg-surface">
              <td className="td text-ink-2">{i + 1}</td>
              <td className="td"><Link href={`/agents/${r.id}`} className="font-medium hover:underline">{r.name}</Link><div className="text-xs text-ink-2">{r.code}</div></td>
              <td className="td">{r.country_code ?? "—"}</td>
              <td className="td num text-right">{r.n}</td>
              <td className="td num text-right">{fmtUsd(r.in_usd)}</td>
              <td className="td num text-right">{fmtUsd(r.out_usd)}</td>
              <td className="td num text-right">{fmtUsd(r.commission)}</td>
              <td className="td num text-right font-semibold text-brand-600">{fmtUsd(r.profit)}</td>
              <td className="td num text-right text-ink-2">{total ? fmtNum((r.profit / total) * 100, 1) : "0.0"}%</td>
            </tr>))}
          </tbody>
        </table>
        {!rows.length && <Empty text={t.noData} />}
      </DataTable>
    </>
  );
}

async function CountryTab({ sp, t, lang, total }: { sp: SP; t: Dict; lang: string; total: number }) {
  const rows = await byCountry(sp);
  const regions = Object.values(rows.reduce<Record<string, { region: string; n: number; in_usd: number; profit: number }>>((acc, r) => {
    const k = r.region || "—";
    acc[k] ??= { region: k, n: 0, in_usd: 0, profit: 0 };
    acc[k].n += r.n; acc[k].in_usd += r.in_usd; acc[k].profit += r.profit;
    return acc;
  }, {})).sort((a, b) => b.profit - a.profit);
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="card overflow-hidden">
        <h2 className="border-b border-line p-3 text-sm font-semibold">{t.region}</h2>
        <DataTable title={`${t.reports} — ${t.region}`} subtitle={`${sp.from} → ${sp.to}`}><table className="w-full">
          <thead><tr><th className="th">{t.region}</th><th className="th text-right">{t.count}</th><th className="th text-right">{t.volume}</th><th className="th text-right">{t.profit}</th></tr></thead>
          <tbody>{regions.map((r) => (
            <tr key={r.region}><td className="td font-medium">{r.region}</td><td className="td num text-right">{r.n}</td>
              <td className="td num text-right">{fmtUsd(r.in_usd)}</td><td className="td num text-right font-semibold text-brand-600">{fmtUsd(r.profit)}</td></tr>))}
          </tbody>
        </table></DataTable>
        {!regions.length && <Empty text={t.noData} />}
      </div>
      <div className="card overflow-x-auto lg:col-span-2">
        <h2 className="border-b border-line p-3 text-sm font-semibold">{t.country}</h2>
        <DataTable title={`${t.reports} — ${t.country}`} subtitle={`${sp.from} → ${sp.to}`}><table className="w-full">
          <thead><tr><th className="th">{t.country}</th><th className="th">{t.region}</th><th className="th text-right">{t.count}</th>
            <th className="th text-right">{t.cashIn}</th><th className="th text-right">{t.cashOut}</th><th className="th text-right">{t.profit}</th><th className="th text-right">{t.share}</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.code ?? "none"} className="hover:bg-surface">
              <td className="td font-medium">{r.code ? `${r.code} · ${lang === "kh" ? r.name_kh || r.name_en : r.name_en}` : "—"}</td>
              <td className="td">{r.region || "—"}</td>
              <td className="td num text-right">{r.n}</td>
              <td className="td num text-right">{fmtUsd(r.in_usd)}</td>
              <td className="td num text-right">{fmtUsd(r.out_usd)}</td>
              <td className="td num text-right font-semibold text-brand-600">{fmtUsd(r.profit)}</td>
              <td className="td num text-right text-ink-2">{total ? fmtNum((r.profit / total) * 100, 1) : "0.0"}%</td>
            </tr>))}
          </tbody>
        </table></DataTable>
        {!rows.length && <Empty text={t.noData} />}
      </div>
    </div>
  );
}

async function GrowthTab({ sp, t }: { sp: SP; t: Dict }) {
  const g = await growth(sp);
  const avg = (x: { n: number; in_usd: number }) => (x.n ? x.in_usd / x.n : 0);
  const months = g.months.map((m, i) => ({ ...m, chg: i ? pct(m.profit, g.months[i - 1].profit) : null, chgIn: i ? pct(m.in_usd, g.months[i - 1].in_usd) : null }));
  return (
    <>
      <p className="mb-3 text-sm text-ink-2">{t.currentPeriod}: <b>{sp.from} → {sp.to}</b> · {t.previousPeriod}: <b>{g.pFrom} → {g.pTo}</b></p>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t.count} value={fmtNum(g.cur.n, 0)} sub={`${t.previousPeriod}: ${fmtNum(g.prev.n, 0)}`} delta={pct(g.cur.n, g.prev.n)} />
        <Stat label={t.volume} value={fmtUsd(g.cur.in_usd)} tone="in" sub={`${t.previousPeriod}: ${fmtUsd(g.prev.in_usd)}`} delta={pct(g.cur.in_usd, g.prev.in_usd)} />
        <Stat label={t.profit} value={fmtUsd(g.cur.profit)} tone="profit" sub={`${t.previousPeriod}: ${fmtUsd(g.prev.profit)}`} delta={pct(g.cur.profit, g.prev.profit)} />
        <Stat label={t.avgPerTx} value={fmtUsd(avg(g.cur))} sub={`${t.previousPeriod}: ${fmtUsd(avg(g.prev))}`} delta={pct(avg(g.cur), avg(g.prev))} />
      </div>
      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <div className="card p-4">
          <h2 className="mb-2 text-sm font-semibold">{t.volume} — {t.currentPeriod} vs {t.previousPeriod}</h2>
          <LineSeries data={g.aligned} xKey="i" series={[
            { key: "cur_in", label: t.currentPeriod, color: COLORS.in },
            { key: "prev_in", label: t.previousPeriod, color: COLORS.prev, dashed: true },
          ]} />
        </div>
        <div className="card p-4">
          <h2 className="mb-2 text-sm font-semibold">{t.profit} — {t.currentPeriod} vs {t.previousPeriod}</h2>
          <LineSeries data={g.aligned} xKey="i" series={[
            { key: "cur_profit", label: t.currentPeriod, color: COLORS.profit },
            { key: "prev_profit", label: t.previousPeriod, color: COLORS.prev, dashed: true },
          ]} />
        </div>
      </div>
      <div className="card overflow-hidden">
        <h2 className="border-b border-line p-3 text-sm font-semibold">{t.growth} — 12 {t.byMonth}</h2>
        <div className="p-4"><BarSeries data={months} xKey="p" series={[{ key: "profit", label: t.profit, color: COLORS.profit }]} height={220} /></div>
        <DataTable title={`${t.growth} — 12 ${t.byMonth}`}><div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className="th">{t.byMonth}</th><th className="th text-right">{t.count}</th><th className="th text-right">{t.volume}</th>
              <th className="th text-right">{t.change}</th><th className="th text-right">{t.profit}</th><th className="th text-right">{t.change}</th></tr></thead>
            <tbody>{[...months].reverse().map((m) => (
              <tr key={m.p}><td className="td font-medium">{m.p}</td><td className="td num text-right">{m.n}</td>
                <td className="td num text-right">{fmtUsd(m.in_usd)}</td><td className="td text-right"><div className="inline-block"><Delta value={m.chgIn} /></div></td>
                <td className="td num text-right font-semibold text-brand-600">{fmtUsd(m.profit)}</td><td className="td text-right"><div className="inline-block"><Delta value={m.chg} /></div></td></tr>))}
            </tbody>
          </table>
        </div></DataTable>
      </div>
    </>
  );
}
