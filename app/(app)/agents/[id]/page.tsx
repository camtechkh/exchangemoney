import Link from "next/link";
import { DataTable } from "@/components/DataTable";
import { notFound } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { q, q1 } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { getSession } from "@/lib/auth";
import { getRules } from "@/lib/data";
import { findRule, type TxType } from "@/lib/commission";
import { fmtUsd, fmtNum } from "@/lib/format";
import { PageHeader, Stat } from "@/components/ui";
import { TxTable, TX_SELECT, type TxRow } from "@/components/TxTable";
import { DeleteButton } from "@/components/forms";
import { deleteAgent } from "../actions";

export default async function AgentDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ err?: string }> }) {
  const { id } = await params;
  const { err } = await searchParams;
  const aid = Number(id) || 0;
  const [{ t, lang }, session, a, stats, txs, rules] = await Promise.all([
    getT(), getSession(),
    q1<Record<string, string | boolean | null> & { id: number; full_name: string; country_code: string | null; region: string | null }>(
      `SELECT a.*, c.region, c.name_kh country_kh, c.name_en country_en FROM agents a LEFT JOIN countries c ON c.code = a.country_code WHERE a.id = $1`, [aid]),
    q1<{ n: number; volume: number; profit: number; commission: number; last: string | null }>(
      `SELECT count(*)::int n, COALESCE(sum(in_usd),0) volume, COALESCE(sum(profit_usd),0) profit,
              COALESCE(sum(commission_usd),0) commission, max(tx_date)::text last
         FROM transactions WHERE agent_id = $1 AND status <> 'cancelled'`, [aid]),
    q<TxRow>(`${TX_SELECT} WHERE x.agent_id = $1 ORDER BY x.tx_date DESC, x.tx_time DESC, x.id DESC LIMIT 50`, [aid]),
    getRules(true),
  ]);
  if (!a) notFound();
  const country = lang === "kh" ? a.country_kh || a.country_en : a.country_en;

  const ctx = { id: a.id, country_code: a.country_code, region: a.region };
  const types: [TxType, string][] = [["exchange", t.typeExchange], ["send", t.typeSend], ["receive", t.typeReceive]];
  const scopeLabel = { agent: t.scopeAgent, country: t.scopeCountry, region: t.scopeRegion, default: t.scopeDefault };
  const g = a.gender === "M" ? t.male : a.gender === "F" ? t.female : a.gender === "O" ? t.other : "—";

  const info: [string, unknown][] = [
    [t.agentCode, a.code], [t.gender, g], [t.kind, a.kind === "agent" ? t.kindAgent : t.kindCustomer],
    [t.scope, a.scope === "local" ? t.scopeLocal : t.scopeIntl], [t.phone, [a.phone, a.phone2].filter(Boolean).join(", ")],
    [t.email, a.email], [t.idNumber, [a.id_type, a.id_number].filter(Boolean).join(" ")],
    [t.country, country ? `${country} (${a.country_code})` : ""], [t.region, a.region], [t.city, a.city], [t.address, a.address],
    [t.bankName, a.bank_name], [t.bankAccount, a.bank_account], [t.note, a.note],
  ];

  return (
    <>
      <PageHeader title={a.full_name} subtitle={`${a.code}${a.active ? "" : " · " + t.inactive}`}>
        <Link href={`/transactions/new?agent=${a.id}`} className="btn-primary"><Plus size={16} /> {t.newTransaction}</Link>
        <Link href={`/agents/${a.id}/edit`} className="btn-ghost"><Pencil size={14} /> {t.edit}</Link>
        {session?.role === "admin" && <DeleteButton action={deleteAgent} id={a.id} label={t.delete} small={false} />}
      </PageHeader>
      {err === "used" && <div className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{t.cannotDeleteUsed}</div>}

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t.count} value={fmtNum(stats?.n, 0)} sub={stats?.last ? `${t.date}: ${stats.last}` : undefined} />
        <Stat label={t.volume} value={fmtUsd(stats?.volume)} tone="in" />
        <Stat label={t.commission} value={fmtUsd(stats?.commission)} />
        <Stat label={t.profit} value={fmtUsd(stats?.profit)} tone="profit" />
      </div>

      <div className="mb-4 grid gap-4 lg:grid-cols-3">
        <div className="card p-4 lg:col-span-2">
          <h2 className="mb-3 font-semibold">{t.agentDetail}</h2>
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            {info.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-line/70 py-1">
                <dt className="text-ink-2">{k}</dt><dd className="text-right font-medium">{(v as string) || "—"}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="card p-4">
          <h2 className="mb-3 font-semibold">{t.commissionApplied}</h2>
          <div className="space-y-2 text-sm">
            {types.map(([ty, label]) => {
              const r = findRule(rules, ctx, ty, 100);
              return (
                <div key={ty} className="rounded-lg bg-surface p-2.5">
                  <div className="flex justify-between"><span>{label}</span>
                    <span className="num font-semibold">{r ? `${fmtNum(r.percent, 2)}%${r.fixed_usd ? ` + $${fmtNum(r.fixed_usd)}` : ""}` : t.noRule}</span></div>
                  {r && <div className="text-xs text-ink-2">{scopeLabel[r.scope]} · {r.name || `#${r.id}`}</div>}
                </div>
              );
            })}
            <p className="text-xs text-ink-2">{t.priorityNote}</p>
            {session?.role === "admin" && <Link href={`/commissions?agent=${a.id}`} className="btn-ghost btn-sm w-full">{t.commissions} →</Link>}
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <h2 className="border-b border-line p-3 font-semibold">{t.recentTx}</h2>
        <DataTable title={`${a.full_name} (${a.code}) — ${t.transactions}`}><TxTable rows={txs} t={t} showAgent={false} /></DataTable>
      </div>
    </>
  );
}
