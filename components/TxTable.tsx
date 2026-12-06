import Link from "next/link";
import type { Dict } from "@/lib/i18n";
import { fmtMoney, fmtUsd, fmtRate } from "@/lib/format";
import { TypeBadge, StatusBadge, Empty } from "./ui";

export type TxRow = {
  id: number; tx_no: string; ref_code: string; tx_type: string; tx_date: string; tx_time: string;
  agent_id: number; agent_code: string; agent_name: string;
  from_currency: string; from_amount: number; to_currency: string; to_amount: number; rate: number;
  commission_amount: number; total_in: number; profit_usd: number; status: string; is_sample?: boolean;
  in_usd?: number; out_usd?: number; commission_usd?: number;
};

export const TX_SELECT = `
  SELECT x.id, x.tx_no, x.ref_code, x.tx_type, x.tx_date, to_char(x.tx_time,'HH24:MI') tx_time,
         x.agent_id, a.code agent_code, a.full_name agent_name,
         x.from_currency, x.from_amount, x.to_currency, x.to_amount, x.rate,
         x.commission_amount, x.total_in, x.profit_usd, x.status, x.is_sample,
         x.in_usd, x.out_usd, x.commission_usd
    FROM transactions x JOIN agents a ON a.id = x.agent_id`;

/** សរុបតាមរូបិយប័ណ្ណ + សរុបជា USD (មិនរាប់ប្រតិបត្តិការដែលបានលុបចោល) */
function totalsOf(rows: TxRow[]) {
  const live = rows.filter((r) => r.status !== "cancelled");
  const cur: Record<string, { cin: number; cout: number; comm: number }> = {};
  const g = (c: string) => (cur[c] ??= { cin: 0, cout: 0, comm: 0 });
  let inUsd = 0, outUsd = 0, commUsd = 0, profit = 0;
  for (const r of live) {
    g(r.from_currency).cin += Number(r.total_in);
    g(r.from_currency).comm += Number(r.commission_amount);
    g(r.to_currency).cout += Number(r.to_amount);
    inUsd += Number(r.in_usd ?? 0); outUsd += Number(r.out_usd ?? 0); commUsd += Number(r.commission_usd ?? 0); profit += Number(r.profit_usd);
  }
  return { n: live.length, cancelled: rows.length - live.length, cur: Object.entries(cur).sort(), inUsd, outUsd, commUsd, profit };
}

export function TxTable({ rows, t, showAgent = true, footLabel }: { rows: TxRow[]; t: Dict; showAgent?: boolean; footLabel?: string }) {
  if (!rows.length) return <Empty text={t.noData} />;
  const T = totalsOf(rows);
  const label = footLabel ?? t.total;
  return (
    <>
      <div className="divide-y divide-line md:hidden">
        {rows.map((r) => (
          <Link key={r.id} href={`/transactions/${r.id}`} className="block p-3 active:bg-surface">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs text-ink-2">
                <TypeBadge type={r.tx_type} t={t} /> {r.tx_date} {r.tx_time}
              </div>
              <StatusBadge status={r.status} t={t} />
            </div>
            <div className="mt-1 flex items-end justify-between gap-2">
              <div className="min-w-0">
                {showAgent && <div className="truncate text-sm font-medium">{r.agent_name}</div>}
                <div className="truncate font-mono text-xs text-ink-2">{r.ref_code} · {r.tx_no} {r.is_sample && <span className="badge bg-amber-100 font-sans text-amber-800">{t.sampleBadge}</span>}</div>
              </div>
              <div className="num text-right text-sm">
                <div className="text-in">+{fmtMoney(r.total_in, r.from_currency)}</div>
                <div className="text-out">−{fmtMoney(r.to_amount, r.to_currency)}</div>
              </div>
            </div>
          </Link>
        ))}
        <div className="space-y-1 bg-surface p-3 text-sm">
          <div className="flex justify-between font-semibold"><span>{label} ({T.n} {t.transactions})</span><span className="num text-brand-600">{t.profit}: {fmtUsd(T.profit)}</span></div>
          {T.cur.map(([c, v]) => (
            <div key={c} className="num flex justify-between gap-2 text-xs">
              <span className="font-mono font-semibold">{c}</span>
              <span className="text-in">+{fmtMoney(v.cin, c)}</span>
              <span className="text-out">−{fmtMoney(v.cout, c)}</span>
            </div>
          ))}
          <div className="num flex justify-between text-xs text-ink-2"><span>≈ USD</span><span>+{fmtUsd(T.inUsd)}</span><span>−{fmtUsd(T.outUsd)}</span></div>
        </div>
      </div>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full">
          <thead><tr>
            <th className="th">{t.date}</th><th className="th">{t.txNo}</th><th className="th">{t.refCode}</th>
            {showAgent && <th className="th">{t.agent}</th>}
            <th className="th">{t.txType}</th>
            <th className="th text-right">{t.cashIn}</th><th className="th text-right">{t.rate}</th>
            <th className="th text-right">{t.cashOut}</th><th className="th text-right">{t.commission}</th>
            <th className="th text-right">{t.profit}</th><th className="th">{t.status}</th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={`hover:bg-surface ${r.status === "cancelled" ? "opacity-50" : ""}`}>
                <td className="td text-xs">{r.tx_date}<div className="text-ink-2">{r.tx_time}</div></td>
                <td className="td font-mono text-xs"><Link href={`/transactions/${r.id}`} className="text-brand-600 hover:underline">{r.tx_no}</Link>{r.is_sample && " "}{r.is_sample && <span className="badge ml-1 bg-amber-100 font-sans text-amber-800">{t.sampleBadge}</span>}</td>
                <td className="td font-mono text-xs">{r.ref_code}</td>
                {showAgent && <td className="td"><Link href={`/agents/${r.agent_id}`} className="hover:underline">{r.agent_name}</Link><div className="text-xs text-ink-2">{r.agent_code}</div></td>}
                <td className="td"><TypeBadge type={r.tx_type} t={t} /></td>
                <td className="td num text-right text-in">{fmtMoney(r.total_in, r.from_currency)}</td>
                <td className="td num text-right text-xs text-ink-2">{fmtRate(r.rate)}</td>
                <td className="td num text-right text-out">{fmtMoney(r.to_amount, r.to_currency)}</td>
                <td className="td num text-right">{fmtMoney(r.commission_amount, r.from_currency)}</td>
                <td className="td num text-right font-medium text-brand-600">{fmtUsd(r.profit_usd)}</td>
                <td className="td"><StatusBadge status={r.status} t={t} /></td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-surface font-semibold">
            {T.cur.map(([c, v], i) => (
              <tr key={c}>
                <td className="td" colSpan={showAgent ? 5 : 4}>
                  {i === 0 ? `${label} (${T.n} ${t.transactions}${T.cancelled ? ` · ${T.cancelled} ${t.statusCancelled}` : ""}) — ` : ""}{t.currency} {c}
                </td>
                <td className="td num text-right text-in">{v.cin ? fmtMoney(v.cin, c) : "—"}</td>
                <td className="td"></td>
                <td className="td num text-right text-out">{v.cout ? fmtMoney(v.cout, c) : "—"}</td>
                <td className="td num text-right">{v.comm ? fmtMoney(v.comm, c) : "—"}</td>
                <td className="td"></td>
                <td className="td"></td>
              </tr>
            ))}
            <tr className="border-t-2 border-field">
              <td className="td font-bold" colSpan={showAgent ? 5 : 4}>{label} ≈ USD ({T.n})</td>
              <td className="td num text-right font-bold text-in">{fmtUsd(T.inUsd)}</td>
              <td className="td"></td>
              <td className="td num text-right font-bold text-out">{fmtUsd(T.outUsd)}</td>
              <td className="td num text-right font-bold">{fmtUsd(T.commUsd)}</td>
              <td className="td num text-right font-bold text-brand-600">{fmtUsd(T.profit)}</td>
              <td className="td"></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}
