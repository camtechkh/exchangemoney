import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, CheckCircle2, Ban } from "lucide-react";
import { q1 } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { getSession } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { fmtMoney, fmtUsd, fmtRate, fmtNum } from "@/lib/format";
import { PageHeader, TypeBadge, StatusBadge } from "@/components/ui";
import { DeleteButton } from "@/components/forms";
import { PrintButton } from "@/components/PrintButton";
import { deleteTransaction, setTxStatus } from "../actions";

type X = {
  id: number; tx_no: string; ref_code: string; tx_type: string; tx_date: string; tx_time: string; status: string;
  from_currency: string; from_amount: number; to_currency: string; to_amount: number; rate: number; market_rate: number;
  fee_mode: string; commission_percent: number; commission_amount: number; commission_usd: number; net_amount: number;
  total_in: number; in_usd: number; out_usd: number; fx_profit_usd: number; profit_usd: number;
  counterparty_name: string; counterparty_phone: string; note: string; created_at: string;
  agent_id: number; agent_code: string; agent_name: string; agent_phone: string; country_code: string | null;
  rule_name: string | null; created_by_name: string | null;
};

export default async function TxDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { id } = await params;
  const { saved } = await searchParams;
  const [{ t }, session, settings, x] = await Promise.all([
    getT(), getSession(), getSettings(),
    q1<X>(
      `SELECT x.*, to_char(x.tx_time,'HH24:MI') tx_time, to_char(x.created_at AT TIME ZONE 'Asia/Phnom_Penh','YYYY-MM-DD HH24:MI') created_at,
              a.code agent_code, a.full_name agent_name, a.phone agent_phone, a.country_code,
              r.name rule_name, u.full_name created_by_name
         FROM transactions x JOIN agents a ON a.id = x.agent_id
         LEFT JOIN commission_rules r ON r.id = x.commission_rule_id
         LEFT JOIN users u ON u.id = x.created_by
        WHERE x.id = $1`, [Number(id) || 0]),
  ]);
  if (!x) notFound();
  const typeLabel = x.tx_type === "exchange" ? t.typeExchange : x.tx_type === "send" ? t.typeSend : t.typeReceive;

  const rows: [string, string, string?][] = [
    [t.amount, fmtMoney(x.from_amount, x.from_currency)],
    [`${t.commission} (${fmtNum(x.commission_percent, 2)}%)`, (x.fee_mode === "deduct" ? "− " : "+ ") + fmtMoney(x.commission_amount, x.from_currency)],
    [t.netAmount, fmtMoney(x.net_amount, x.from_currency)],
    [t.rate, `1 ${x.from_currency} = ${fmtRate(x.rate)} ${x.to_currency}`],
    [t.totalReceive, fmtMoney(x.total_in, x.from_currency), "text-in font-bold"],
    [t.receiverGets, fmtMoney(x.to_amount, x.to_currency), "text-out font-bold text-base"],
  ];

  return (
    <>
      <PageHeader title={x.tx_no} subtitle={typeLabel}>
        <PrintButton label={t.print} />
        <Link href={`/transactions/${x.id}/edit`} className="btn-ghost"><Pencil size={14} /> {t.edit}</Link>
        {x.status !== "completed" && (
          <form action={setTxStatus}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="status" value="completed" />
            <button className="btn-ghost text-emerald-700"><CheckCircle2 size={14} /> {t.statusCompleted}</button></form>
        )}
        {x.status !== "cancelled" && (
          <form action={setTxStatus}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="status" value="cancelled" />
            <button className="btn-ghost text-gray-600"><Ban size={14} /> {t.statusCancelled}</button></form>
        )}
        {session?.role === "admin" && <DeleteButton action={deleteTransaction} id={x.id} label={t.delete} small={false} />}
      </PageHeader>
      {saved && <div className="no-print mb-3 flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle2 size={18} /> {t.saved}</div>}

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        {/* Receipt */}
        <div className="card mx-auto w-full max-w-xl p-5">
          <div className="border-b border-dashed border-line pb-3 text-center">
            <div className="text-lg font-bold">{settings.company_name}</div>
            {settings.company_name_en && <div className="text-sm text-ink-2">{settings.company_name_en}</div>}
            {(settings.company_phone || settings.company_address) && <div className="text-xs text-ink-2">{[settings.company_address, settings.company_phone].filter(Boolean).join(" · ")}</div>}
            <div className="mt-2 text-sm font-semibold">{t.receipt} · {typeLabel}</div>
          </div>
          <dl className="space-y-1.5 border-b border-dashed border-line py-3 text-sm">
            <R k={t.txNo} v={x.tx_no} mono />
            <R k={t.refCode} v={x.ref_code} mono />
            <R k={t.date} v={`${x.tx_date} ${x.tx_time}`} />
            <R k={t.agent} v={`${x.agent_name} (${x.agent_code})`} />
            {x.agent_phone && <R k={t.phone} v={x.agent_phone} />}
            {x.counterparty_name && <R k={t.counterparty} v={`${x.counterparty_name} ${x.counterparty_phone}`} />}
          </dl>
          <dl className="space-y-1.5 py-3 text-sm">
            {rows.map(([k, v, c]) => <R key={k} k={k} v={v} cls={c} />)}
          </dl>
          {x.note && <p className="border-t border-dashed border-line pt-2 text-sm text-ink-2">{t.note}: {x.note}</p>}
          <div className="mt-3 flex items-center justify-between text-xs text-ink-2">
            <StatusBadge status={x.status} t={t} />
            <span>{x.created_by_name ? `${t.createdBy}: ${x.created_by_name} · ` : ""}{x.created_at}</span>
          </div>
        </div>

        {/* Internal info */}
        <div className="no-print card h-fit p-4">
          <h2 className="mb-2 font-semibold">{t.profit}</h2>
          <dl className="space-y-1.5 text-sm">
            <R k={t.txType} v="" node={<TypeBadge type={x.tx_type} t={t} />} />
            <R k={t.cashIn + " (USD)"} v={fmtUsd(x.in_usd)} cls="text-in" />
            <R k={t.cashOut + " (USD)"} v={fmtUsd(x.out_usd)} cls="text-out" />
            <R k={t.marketRate} v={fmtRate(x.market_rate)} />
            <R k={t.commission} v={fmtUsd(x.commission_usd)} />
            <R k={t.fxProfit} v={fmtUsd(x.fx_profit_usd)} />
            <R k={t.profit} v={fmtUsd(x.profit_usd)} cls="text-brand-600 font-bold" />
            <R k={t.ruleUsed} v={x.rule_name ?? (x.commission_amount ? t.overrideFee : t.noRule)} />
          </dl>
          <Link href={`/agents/${x.agent_id}`} className="btn-ghost btn-sm mt-3 w-full">{x.agent_name} →</Link>
        </div>
      </div>
    </>
  );
}

function R({ k, v, cls = "", mono, node }: { k: string; v: string; cls?: string; mono?: boolean; node?: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-2">{k}</dt>
      <dd className={`num text-right ${mono ? "font-mono text-xs" : ""} ${cls}`}>{node ?? v}</dd>
    </div>
  );
}
