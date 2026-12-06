import Link from "next/link";
import { DataTable } from "@/components/DataTable";
import { q } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { PageHeader, Empty } from "@/components/ui";
import { TxTable, TX_SELECT, type TxRow } from "@/components/TxTable";

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q: term = "" } = await searchParams;
  const { t } = await getT();
  const like = `%${term.trim().toLowerCase()}%`;
  const [agents, txs] = term.trim()
    ? await Promise.all([
        q<{ id: number; code: string; full_name: string; phone: string; country_code: string | null }>(
          `SELECT id, code, full_name, phone, country_code FROM agents
            WHERE lower(code) LIKE $1 OR lower(full_name) LIKE $1 OR phone LIKE $1 OR lower(id_number) LIKE $1 OR lower(email) LIKE $1
            ORDER BY full_name LIMIT 20`, [like]),
        q<TxRow>(`${TX_SELECT} WHERE lower(x.tx_no) LIKE $1 OR lower(x.ref_code) LIKE $1 OR lower(x.counterparty_name) LIKE $1
                   OR x.counterparty_phone LIKE $1 OR lower(a.full_name) LIKE $1 OR lower(a.code) LIKE $1
                  ORDER BY x.tx_date DESC, x.tx_time DESC LIMIT 50`, [like]),
      ])
    : [[], []];
  return (
    <>
      <PageHeader title={`${t.searchResults}: “${term}”`} />
      <div className="card mb-4 overflow-hidden">
        <h2 className="border-b border-line p-3 text-sm font-semibold">{t.agents} ({agents.length})</h2>
        {agents.length === 0 ? <Empty text={t.noData} /> : (
          <ul className="divide-y divide-line">
            {agents.map((a) => (
              <li key={a.id}><Link href={`/agents/${a.id}`} className="flex justify-between gap-2 p-3 text-sm hover:bg-surface">
                <span><span className="mr-2 font-mono text-xs text-ink-2">{a.code}</span><b>{a.full_name}</b></span>
                <span className="text-ink-2">{a.phone} {a.country_code}</span></Link></li>
            ))}
          </ul>
        )}
      </div>
      <div className="card overflow-hidden">
        <h2 className="border-b border-line p-3 text-sm font-semibold">{t.transactions} ({txs.length})</h2>
        <DataTable title={`${t.searchResults}: ${term}`}><TxTable rows={txs} t={t} /></DataTable>
      </div>
      <Link href={`/transactions?q=${encodeURIComponent(term)}`} className="btn-ghost mt-3">{t.transactions} → {t.filter}</Link>
    </>
  );
}
