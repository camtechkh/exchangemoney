import Link from "next/link";
import { DataTable } from "@/components/DataTable";
import { Plus } from "lucide-react";
import { q } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { getCountries } from "@/lib/data";
import { fmtUsd } from "@/lib/format";
import { PageHeader, Pagination, Empty } from "@/components/ui";

const PER = 30;

export default async function AgentsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { t, lang } = await getT();
  const page = Math.max(1, Number(sp.page) || 1);
  const where: string[] = [];
  const params: unknown[] = [];
  if (sp.q) {
    params.push(`%${sp.q.toLowerCase()}%`);
    const p = `$${params.length}`;
    where.push(`(lower(a.code) LIKE ${p} OR lower(a.full_name) LIKE ${p} OR a.phone LIKE ${p} OR lower(a.id_number) LIKE ${p} OR lower(a.email) LIKE ${p})`);
  }
  if (sp.kind) { params.push(sp.kind); where.push(`a.kind = $${params.length}`); }
  if (sp.scope) { params.push(sp.scope); where.push(`a.scope = $${params.length}`); }
  if (sp.country) { params.push(sp.country); where.push(`a.country_code = $${params.length}`); }
  if (sp.active === "1") where.push("a.active"); else if (sp.active === "0") where.push("NOT a.active");
  const w = where.length ? "WHERE " + where.join(" AND ") : "";

  const [rows, cnt, countries] = await Promise.all([
    q<{ id: number; code: string; full_name: string; gender: string; phone: string; kind: string; scope: string; country_code: string | null;
        country: string | null; active: boolean; is_sample: boolean; n: number; volume: number; profit: number }>(
      `SELECT a.id, a.code, a.full_name, a.gender, a.phone, a.kind, a.scope, a.country_code, a.active, a.is_sample,
              ${lang === "kh" ? "COALESCE(NULLIF(c.name_kh,''), c.name_en)" : "c.name_en"} AS country,
              COALESCE(s.n,0)::int n, COALESCE(s.volume,0) volume, COALESCE(s.profit,0) profit
         FROM agents a
         LEFT JOIN countries c ON c.code = a.country_code
         LEFT JOIN LATERAL (SELECT count(*) n, sum(in_usd) volume, sum(profit_usd) profit
                              FROM transactions x WHERE x.agent_id = a.id AND x.status <> 'cancelled') s ON true
         ${w} ORDER BY a.full_name LIMIT ${PER} OFFSET ${(page - 1) * PER}`, params),
    q<{ n: number }>(`SELECT count(*)::int n FROM agents a ${w}`, params),
    getCountries(),
  ]);
  const total = cnt[0]?.n ?? 0;
  const g = (x: string) => (x === "M" ? t.male : x === "F" ? t.female : x === "O" ? t.other : "—");

  return (
    <>
      <PageHeader title={t.agents} subtitle={`${total} ${t.records}`}>
        <Link href="/agents/new" className="btn-primary"><Plus size={16} /> {t.newAgent}</Link>
      </PageHeader>

      <form className="card no-print mb-3 grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-6">
        <input name="q" defaultValue={sp.q} placeholder={t.searchPlaceholder} className="input lg:col-span-2" />
        <select name="kind" defaultValue={sp.kind ?? ""} className="input">
          <option value="">{t.kind}: {t.all}</option>
          <option value="agent">{t.kindAgent}</option>
          <option value="customer">{t.kindCustomer}</option>
        </select>
        <select name="scope" defaultValue={sp.scope ?? ""} className="input">
          <option value="">{t.scope}: {t.all}</option>
          <option value="local">{t.scopeLocal}</option>
          <option value="international">{t.scopeIntl}</option>
        </select>
        <select name="country" defaultValue={sp.country ?? ""} className="input">
          <option value="">{t.country}: {t.all}</option>
          {countries.map((c) => <option key={c.code} value={c.code}>{lang === "kh" ? c.name_kh || c.name_en : c.name_en}</option>)}
        </select>
        <div className="flex gap-2">
          <button className="btn-primary flex-1">{t.search}</button>
          <Link href="/agents" className="btn-ghost">{t.clear}</Link>
        </div>
      </form>

      <div className="card overflow-hidden">
        {rows.length === 0 ? <Empty text={t.noData} /> : (
          <DataTable title={t.agents}>
            {/* Mobile cards */}
            <div className="divide-y divide-line md:hidden">
              {rows.map((r) => (
                <Link key={r.id} href={`/agents/${r.id}`} className="flex items-center justify-between gap-3 p-3 active:bg-surface">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{r.full_name} {!r.active && <span className="badge bg-gray-100 text-gray-500">{t.inactive}</span>}</div>
                    <div className="text-xs text-ink-2">{r.code} · {r.phone || "—"} · {r.country ?? "—"}</div>
                  </div>
                  <div className="text-right text-xs">
                    <div className="num font-semibold">{r.n}</div>
                    <div className="num text-ink-2">{fmtUsd(r.volume)}</div>
                  </div>
                </Link>
              ))}
            </div>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full">
                <thead><tr>
                  <th className="th">{t.agentCode}</th><th className="th">{t.fullName}</th><th className="th">{t.gender}</th>
                  <th className="th">{t.phone}</th><th className="th">{t.country}</th><th className="th">{t.kind}</th>
                  <th className="th text-right">{t.count}</th><th className="th text-right">{t.volume}</th><th className="th text-right">{t.profit}</th>
                </tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-surface">
                      <td className="td font-mono text-xs"><Link className="text-brand-600 hover:underline" href={`/agents/${r.id}`}>{r.code}</Link></td>
                      <td className="td"><Link href={`/agents/${r.id}`} className="font-medium hover:underline">{r.full_name}</Link>
                        {!r.active && <span className="badge ml-1 bg-gray-100 text-gray-500">{t.inactive}</span>}
                        {r.is_sample && <span className="badge ml-1 bg-amber-100 text-amber-800">{t.sampleBadge}</span>}</td>
                      <td className="td">{g(r.gender)}</td>
                      <td className="td">{r.phone || "—"}</td>
                      <td className="td">{r.country ?? "—"}</td>
                      <td className="td text-xs">{r.kind === "agent" ? t.kindAgent : t.kindCustomer} · {r.scope === "local" ? t.scopeLocal : t.scopeIntl}</td>
                      <td className="td num text-right">{r.n}</td>
                      <td className="td num text-right">{fmtUsd(r.volume)}</td>
                      <td className="td num text-right text-brand-600">{fmtUsd(r.profit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DataTable>
        )}
        <Pagination page={page} pages={Math.ceil(total / PER)} total={total} base="/agents" params={{ q: sp.q, kind: sp.kind, scope: sp.scope, country: sp.country }} t={t} />
      </div>
    </>
  );
}
