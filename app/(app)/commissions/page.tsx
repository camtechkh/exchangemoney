import Link from "next/link";
import { DataTable } from "@/components/DataTable";
import { q } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getT } from "@/lib/i18n-server";
import { getCountries, getRegions, getAgentsLite } from "@/lib/data";
import { fmtNum } from "@/lib/format";
import { PageHeader, Empty } from "@/components/ui";
import { DeleteButton } from "@/components/forms";
import { RuleForm } from "./RuleForm";
import { deleteRule } from "./actions";
import type { Rule } from "@/lib/commission";

type R = Rule & { note: string; agent_name: string | null; agent_code: string | null; country_name: string | null; used: number };

export default async function CommissionsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const [{ t, lang }, rules, countries, regions, agents] = await Promise.all([
    getT(),
    q<R>(`SELECT r.*, a.full_name agent_name, a.code agent_code,
                 COALESCE(NULLIF(c.name_kh,''), c.name_en) country_kh, c.name_en country_name,
                 (SELECT count(*)::int FROM transactions x WHERE x.commission_rule_id = r.id) used
            FROM commission_rules r
            LEFT JOIN agents a ON a.id = r.agent_id
            LEFT JOIN countries c ON c.code = r.country_code
           ORDER BY CASE r.scope WHEN 'agent' THEN 1 WHEN 'country' THEN 2 WHEN 'region' THEN 3 ELSE 4 END, r.id`),
    getCountries(), getRegions(), getAgentsLite(false),
  ]);
  const editing = sp.edit ? rules.find((r) => r.id === Number(sp.edit)) : undefined;
  const scopeLabel = { agent: t.scopeAgent, country: t.scopeCountry, region: t.scopeRegion, default: t.scopeDefault };
  const typeLabel = (x: string | null) => (x === "exchange" ? t.typeExchange : x === "send" ? t.typeSend : x === "receive" ? t.typeReceive : t.all);
  const shown = sp.agent ? rules.filter((r) => r.agent_id === Number(sp.agent) || r.scope !== "agent") : rules;

  return (
    <>
      <PageHeader title={t.commissions} subtitle={t.priorityNote} />
      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className="card overflow-hidden">
          {shown.length === 0 ? <Empty text={t.noData} /> : (
            <DataTable title={t.commissions}><div className="overflow-x-auto">
              <table className="w-full">
                <thead><tr>
                  <th className="th">{t.ruleScope}</th><th className="th">{t.ruleName}</th><th className="th">{t.appliesTo}</th>
                  <th className="th text-right">%</th><th className="th text-right">{t.fixedUsd}</th>
                  <th className="th">Min/Max</th><th className="th">{t.amountRange}</th><th className="th text-right">{t.count}</th><th className="th"></th>
                </tr></thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.id} className={`hover:bg-surface ${r.active ? "" : "opacity-50"} ${editing?.id === r.id ? "bg-brand-50" : ""}`}>
                      <td className="td">
                        <div className="text-xs text-ink-2">{scopeLabel[r.scope]}</div>
                        <div className="font-medium">
                          {r.scope === "agent" ? `${r.agent_code} · ${r.agent_name}` :
                           r.scope === "country" ? `${r.country_code} · ${lang === "kh" ? (r as unknown as { country_kh: string }).country_kh : r.country_name}` :
                           r.scope === "region" ? r.region : "★"}
                        </div>
                      </td>
                      <td className="td">{r.name}</td>
                      <td className="td text-xs">{typeLabel(r.tx_type)}</td>
                      <td className="td num text-right font-semibold">{fmtNum(r.percent, 2)}</td>
                      <td className="td num text-right">{r.fixed_usd ? `$${fmtNum(r.fixed_usd)}` : "—"}</td>
                      <td className="td num text-xs">{r.min_fee_usd != null ? `$${fmtNum(r.min_fee_usd)}` : "—"} / {r.max_fee_usd != null ? `$${fmtNum(r.max_fee_usd)}` : "—"}</td>
                      <td className="td num text-xs">{r.amount_from_usd != null || r.amount_to_usd != null ? `$${fmtNum(r.amount_from_usd ?? 0, 0)} – ${r.amount_to_usd != null ? "$" + fmtNum(r.amount_to_usd, 0) : "∞"}` : "—"}</td>
                      <td className="td num text-right">{r.used}</td>
                      <td className="td">
                        <div className="flex justify-end gap-1">
                          <Link href={`/commissions?edit=${r.id}`} className="btn-ghost btn-sm">{t.edit}</Link>
                          <DeleteButton action={deleteRule} id={r.id} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div></DataTable>
          )}
        </div>
        <div className="lg:sticky lg:top-16 lg:self-start">
          <RuleForm rule={editing} regions={regions} countries={countries} agents={agents}
            defaultAgent={sp.agent ? Number(sp.agent) : undefined} />
        </div>
      </div>
    </>
  );
}
