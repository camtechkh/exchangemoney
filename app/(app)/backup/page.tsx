import { DatabaseBackup, FileSpreadsheet, FileText } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getT } from "@/lib/i18n-server";
import { q1 } from "@/lib/db";
import { monthStart, todayStr, fmtNum } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import { DateRange } from "@/components/DateRange";

export default async function BackupPage() {
  await requireAdmin();
  const { t } = await getT();
  const c = await q1<{ tx: number; agents: number; first: string | null; last: string | null }>(
    `SELECT (SELECT count(*)::int FROM transactions) tx, (SELECT count(*)::int FROM agents) agents,
            (SELECT min(tx_date)::text FROM transactions) first, (SELECT max(tx_date)::text FROM transactions) last`);
  const today = todayStr();
  return (
    <>
      <PageHeader title={t.backup} subtitle={t.backupHint} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card p-4"><div className="text-xs text-ink-2">{t.transactions}</div><div className="num text-xl font-bold">{fmtNum(c?.tx, 0)}</div></div>
        <div className="card p-4"><div className="text-xs text-ink-2">{t.agents}</div><div className="num text-xl font-bold">{fmtNum(c?.agents, 0)}</div></div>
        <div className="card col-span-2 p-4"><div className="text-xs text-ink-2">{t.period}</div><div className="num text-xl font-bold">{c?.first ?? "—"} → {c?.last ?? "—"}</div></div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card flex flex-col gap-3 p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><FileSpreadsheet size={26} /></span>
            <div><h2 className="font-semibold">{t.backupExcel}</h2><p className="text-sm text-ink-2">{t.backupExcelHint}</p></div>
          </div>
          <a href="/api/backup" className="btn-primary mt-auto"><DatabaseBackup size={16} /> {t.download} .xlsx</a>
        </div>
        <form action="/backup/print" target="_blank" className="card flex flex-col gap-3 p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-xl bg-red-50 text-red-600"><FileText size={26} /></span>
            <div><h2 className="font-semibold">{t.backupPdf}</h2><p className="text-sm text-ink-2">{t.backupPdfHint}</p></div>
          </div>
          <DateRange from={c?.first ?? monthStart(today)} to={today} />
          <button className="btn-primary mt-auto"><FileText size={16} /> {t.openPrint}</button>
        </form>
      </div>
    </>
  );
}
