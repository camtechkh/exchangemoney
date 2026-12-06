import { requireAdmin } from "@/lib/auth";
import { getT } from "@/lib/i18n-server";
import { q } from "@/lib/db";
import { getSettings } from "@/lib/data";
import { totals, byCurrency, byAgent } from "@/lib/reports";
import { fmtMoney, fmtUsd, fmtRate, fmtNum, isDate, monthStart, todayStr } from "@/lib/format";
import { AutoPrint } from "@/components/AutoPrint";
import { PrintButton } from "@/components/PrintButton";

type R = { tx_no: string; ref_code: string; tx_date: string; tx_time: string; tx_type: string; status: string; agent_code: string; agent_name: string;
  from_currency: string; total_in: number; rate: number; to_currency: string; to_amount: number; commission_amount: number; profit_usd: number };

export default async function BackupPrint({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const today = todayStr();
  const from = isDate(sp.from) ? sp.from : monthStart(today);
  const to = isDate(sp.to) ? sp.to : today;
  const f = { from, to, group: "day" as const };
  const [{ t }, st, tot, cur, ag, rows, agents] = await Promise.all([
    getT(), getSettings(), totals(f), byCurrency(f), byAgent(f),
    q<R>(`SELECT x.tx_no, x.ref_code, x.tx_date, to_char(x.tx_time,'HH24:MI') tx_time, x.tx_type, x.status, a.code agent_code, a.full_name agent_name,
            x.from_currency, x.total_in, x.rate, x.to_currency, x.to_amount, x.commission_amount, x.profit_usd
            FROM transactions x JOIN agents a ON a.id = x.agent_id WHERE x.tx_date BETWEEN $1 AND $2 ORDER BY x.tx_date, x.tx_time, x.id`, [from, to]),
    q<{ code: string; full_name: string; gender: string; phone: string; country_code: string | null; kind: string; id_number: string; address: string }>(
      `SELECT code, full_name, gender, phone, country_code, kind, id_number, address FROM agents ORDER BY code`),
  ]);
  const type: Record<string, string> = { exchange: t.typeExchange, send: t.typeSend, receive: t.typeReceive };
  const status: Record<string, string> = { completed: t.statusCompleted, pending: t.statusPending, cancelled: t.statusCancelled };
  const th = "border border-gray-300 bg-gray-100 px-2 py-1 text-left font-semibold";
  const td = "border border-gray-200 px-2 py-1";
  return (
    <div className="bg-white p-4 text-[0.8rem] print:p-0">
      <AutoPrint />
      <style>{`@page { size: A4 landscape; margin: 10mm } thead { display: table-header-group } tr { break-inside: avoid }`}</style>
      <div className="no-print mb-3 flex justify-end"><PrintButton label={t.print} /></div>
      <h1 className="text-xl font-bold">{st.company_name} — {t.backup}</h1>
      <p className="text-ink-2">{t.period}: {from} → {to} · {t.generatedAt}: {new Date().toLocaleString("en-GB", { timeZone: "Asia/Phnom_Penh" })}</p>

      <h2 className="mt-4 mb-1 text-base font-bold">{t.summary}</h2>
      <table className="w-full border-collapse"><tbody>
        <tr><td className={th}>{t.count}</td><td className={td}>{fmtNum(tot.n, 0)}</td><td className={th}>{t.cashIn}</td><td className={td}>{fmtUsd(tot.in_usd)}</td>
          <td className={th}>{t.cashOut}</td><td className={td}>{fmtUsd(tot.out_usd)}</td><td className={th}>{t.commission}</td><td className={td}>{fmtUsd(tot.commission)}</td>
          <td className={th}>{t.profit}</td><td className={td}><b>{fmtUsd(tot.profit)}</b></td></tr>
      </tbody></table>

      <h2 className="mt-4 mb-1 text-base font-bold">{t.byCurrency}</h2>
      <table className="w-full border-collapse"><thead><tr><th className={th}>{t.currency}</th><th className={th}>{t.cashIn}</th><th className={th}>{t.cashOut}</th><th className={th}>{t.net}</th></tr></thead>
        <tbody>{cur.map((c) => <tr key={c.cur}><td className={td}>{c.cur}</td><td className={`${td} text-right`}>{fmtMoney(c.cin, c.cur)}</td><td className={`${td} text-right`}>{fmtMoney(c.cout, c.cur)}</td><td className={`${td} text-right`}>{fmtMoney(c.cin - c.cout, c.cur)}</td></tr>)}</tbody></table>

      <h2 className="mt-4 mb-1 text-base font-bold">{t.reportAgents}</h2>
      <table className="w-full border-collapse"><thead><tr><th className={th}>{t.code}</th><th className={th}>{t.agent}</th><th className={th}>{t.count}</th><th className={th}>{t.cashIn}</th><th className={th}>{t.cashOut}</th><th className={th}>{t.profit}</th></tr></thead>
        <tbody>{ag.map((a) => <tr key={a.id}><td className={td}>{a.code}</td><td className={td}>{a.name}</td><td className={`${td} text-right`}>{a.n}</td><td className={`${td} text-right`}>{fmtUsd(a.in_usd)}</td><td className={`${td} text-right`}>{fmtUsd(a.out_usd)}</td><td className={`${td} text-right`}>{fmtUsd(a.profit)}</td></tr>)}</tbody></table>

      <h2 className="mt-4 mb-1 text-base font-bold" style={{ breakBefore: "page" }}>{t.transactions} ({rows.length})</h2>
      <table className="w-full border-collapse">
        <thead><tr>{[t.date, t.txNo, t.refCode, t.agent, t.txType, t.cashIn, t.rate, t.cashOut, t.commission, t.profit, t.status].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.tx_no}>
            <td className={td}>{r.tx_date} {r.tx_time}</td><td className={td}>{r.tx_no}</td><td className={td}>{r.ref_code}</td><td className={td}>{r.agent_code} · {r.agent_name}</td>
            <td className={td}>{type[r.tx_type]}</td><td className={`${td} text-right`}>{fmtMoney(r.total_in, r.from_currency)}</td><td className={`${td} text-right`}>{fmtRate(r.rate)}</td>
            <td className={`${td} text-right`}>{fmtMoney(r.to_amount, r.to_currency)}</td><td className={`${td} text-right`}>{fmtMoney(r.commission_amount, r.from_currency)}</td>
            <td className={`${td} text-right`}>{fmtUsd(r.profit_usd)}</td><td className={td}>{status[r.status]}</td>
          </tr>))}</tbody>
      </table>

      <h2 className="mt-4 mb-1 text-base font-bold" style={{ breakBefore: "page" }}>{t.agents} ({agents.length})</h2>
      <table className="w-full border-collapse">
        <thead><tr>{[t.agentCode, t.fullName, t.gender, t.phone, t.country, t.kind, t.idNumber, t.address].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
        <tbody>{agents.map((a) => (
          <tr key={a.code}><td className={td}>{a.code}</td><td className={td}>{a.full_name}</td><td className={td}>{a.gender === "M" ? t.male : a.gender === "F" ? t.female : ""}</td>
            <td className={td}>{a.phone}</td><td className={td}>{a.country_code}</td><td className={td}>{a.kind === "agent" ? t.kindAgent : t.kindCustomer}</td>
            <td className={td}>{a.id_number}</td><td className={td}>{a.address}</td></tr>))}</tbody>
      </table>
    </div>
  );
}
