import Link from "next/link";
import { DataTable } from "@/components/DataTable";
import { Plus, Download } from "lucide-react";
import { q } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { getCurrencies, getAgentsLite } from "@/lib/data";
import { buildTxWhere } from "@/lib/txfilter";
import { fmtUsd, fmtNum } from "@/lib/format";
import { PageHeader, Pagination } from "@/components/ui";
import { TxTable, TX_SELECT, type TxRow } from "@/components/TxTable";
import { DateRange } from "@/components/DateRange";

const PER = 50;

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { t } = await getT();
  const page = Math.max(1, Number(sp.page) || 1);
  const { where, params } = buildTxWhere(sp);
  const sumWhere = where ? `${where} AND x.status <> 'cancelled'` : "WHERE x.status <> 'cancelled'";
  const [rows, totals, currencies, agents] = await Promise.all([
    q<TxRow>(`${TX_SELECT} ${where} ORDER BY x.tx_date DESC, x.tx_time DESC, x.id DESC LIMIT ${PER} OFFSET ${(page - 1) * PER}`, params),
    q<{ n: number; all_n: number; in_usd: number; out_usd: number; comm: number; profit: number }>(
      `SELECT (SELECT count(*)::int FROM transactions x JOIN agents a ON a.id=x.agent_id ${where}) all_n,
              count(*)::int n, COALESCE(sum(in_usd),0) in_usd, COALESCE(sum(out_usd),0) out_usd,
              COALESCE(sum(commission_usd),0) comm, COALESCE(sum(profit_usd),0) profit
         FROM transactions x JOIN agents a ON a.id = x.agent_id ${sumWhere}`, params),
    getCurrencies(),
    getAgentsLite(false),
  ]);
  const tot = totals[0];
  const qs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && k !== "page") as [string, string][]).toString();

  return (
    <>
      <PageHeader title={t.transactions}>
        <a href={`/api/export/transactions?${qs}`} className="btn-ghost"><Download size={16} /> {t.exportAllExcel}</a>
        <Link href="/transactions/new" className="btn-primary"><Plus size={16} /> {t.newTransaction}</Link>
      </PageHeader>

      <form key={qs} className="card no-print mb-3 grid gap-2 p-3 lg:grid-cols-4">
        <div className="lg:col-span-2"><DateRange from={sp.from} to={sp.to} /></div>
        <div className="grid grid-cols-2 gap-2 lg:col-span-2">
          <input name="q" defaultValue={sp.q} placeholder={t.searchPlaceholder} className="input col-span-2" />
          <select name="type" defaultValue={sp.type ?? ""} className="input">
            <option value="">{t.txType}: {t.all}</option>
            <option value="exchange">{t.typeExchange}</option>
            <option value="send">{t.typeSend}</option>
            <option value="receive">{t.typeReceive}</option>
          </select>
          <select name="status" defaultValue={sp.status ?? ""} className="input">
            <option value="">{t.status}: {t.all}</option>
            <option value="completed">{t.statusCompleted}</option>
            <option value="pending">{t.statusPending}</option>
            <option value="cancelled">{t.statusCancelled}</option>
          </select>
          <select name="cur" defaultValue={sp.cur ?? ""} className="input">
            <option value="">{t.currency}: {t.all}</option>
            {currencies.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
          </select>
          <select name="agent" defaultValue={sp.agent ?? ""} className="input">
            <option value="">{t.agentsShort}: {t.all}</option>
            {agents.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.full_name}</option>)}
          </select>
          <div className="col-span-2 flex gap-2">
            <button className="btn-primary flex-1">{t.search}</button>
            <Link href="/transactions" className="btn-ghost">{t.clear}</Link>
          </div>
        </div>
      </form>

      <div className="mb-3 grid grid-cols-2 gap-2 lg:grid-cols-5">
        <Mini label={t.count} value={fmtNum(tot?.n, 0)} />
        <Mini label={t.cashIn + " (USD)"} value={fmtUsd(tot?.in_usd)} cls="text-in" />
        <Mini label={t.cashOut + " (USD)"} value={fmtUsd(tot?.out_usd)} cls="text-out" />
        <Mini label={t.commission} value={fmtUsd(tot?.comm)} />
        <Mini label={t.profit} value={fmtUsd(tot?.profit)} cls="text-brand-600" />
      </div>

      <div className="card overflow-hidden">
        <DataTable title={t.transactions} subtitle={[sp.from, sp.to].filter(Boolean).join(" → ")}>
          <TxTable rows={rows} t={t} footLabel={(tot?.all_n ?? 0) > PER ? t.totalThisPage : t.total} />
        </DataTable>
        <Pagination page={page} pages={Math.ceil((tot?.all_n ?? 0) / PER)} total={tot?.all_n ?? 0} base="/transactions" params={sp} t={t} />
      </div>
    </>
  );
}

function Mini({ label, value, cls = "" }: { label: string; value: string; cls?: string }) {
  return (
    <div className="card px-3 py-2">
      <div className="text-xs text-ink-2">{label}</div>
      <div className={`num text-sm font-bold lg:text-base ${cls}`}>{value}</div>
    </div>
  );
}
