"use client";
import { useState } from "react";
import Link from "next/link";
import { useT } from "@/components/I18nProvider";
import { SubmitButton } from "@/components/forms";
import { saveRule } from "./actions";
import type { Rule } from "@/lib/commission";

export function RuleForm({ rule, regions, countries, agents, defaultAgent }: {
  rule?: Rule & { note?: string }; regions: string[];
  countries: { code: string; name_kh: string; name_en: string }[];
  agents: { id: number; code: string; full_name: string }[];
  defaultAgent?: number;
}) {
  const { t, lang } = useT();
  const [scope, setScope] = useState<string>(rule?.scope ?? (defaultAgent ? "agent" : "country"));
  const v = (x: number | null | undefined) => (x == null ? "" : String(x));
  return (
    <form action={saveRule} className="card p-4" key={rule?.id ?? "new"}>
      <h2 className="mb-3 font-semibold">{rule ? `${t.edit} #${rule.id}` : t.newRule}</h2>
      {rule && <input type="hidden" name="id" value={rule.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label">{t.ruleName}</label>
          <input name="name" defaultValue={rule?.name ?? ""} className="input" placeholder="e.g. Thailand 1.5%" />
        </div>
        <div>
          <label className="label">{t.ruleScope}</label>
          <select name="scope" value={scope} onChange={(e) => setScope(e.target.value)} className="input">
            <option value="agent">{t.scopeAgent}</option>
            <option value="country">{t.scopeCountry}</option>
            <option value="region">{t.scopeRegion}</option>
            <option value="default">{t.scopeDefault}</option>
          </select>
        </div>
        <div>
          {scope === "agent" && (<>
            <label className="label">{t.scopeAgent}</label>
            <select name="agent_id" defaultValue={v(rule?.agent_id ?? defaultAgent)} className="input" required>
              <option value="">—</option>
              {agents.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.full_name}</option>)}
            </select></>)}
          {scope === "country" && (<>
            <label className="label">{t.scopeCountry}</label>
            <select name="country_code" defaultValue={rule?.country_code ?? ""} className="input" required>
              <option value="">—</option>
              {countries.map((c) => <option key={c.code} value={c.code}>{c.code} · {lang === "kh" ? c.name_kh || c.name_en : c.name_en}</option>)}
            </select></>)}
          {scope === "region" && (<>
            <label className="label">{t.scopeRegion}</label>
            <input name="region" list="regions" defaultValue={rule?.region ?? ""} className="input" required />
            <datalist id="regions">{regions.map((r) => <option key={r} value={r} />)}</datalist></>)}
        </div>
        <div>
          <label className="label">{t.appliesTo}</label>
          <select name="tx_type" defaultValue={rule?.tx_type ?? ""} className="input">
            <option value="">{t.all}</option>
            <option value="exchange">{t.typeExchange}</option>
            <option value="send">{t.typeSend}</option>
            <option value="receive">{t.typeReceive}</option>
          </select>
        </div>
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={rule?.active ?? true} className="size-4" /> {t.active}
        </label>
        <div><label className="label">{t.percent}</label><input name="percent" type="number" step="any" min="0" defaultValue={v(rule?.percent ?? 1)} className="input num" /></div>
        <div><label className="label">{t.fixedUsd}</label><input name="fixed_usd" type="number" step="any" min="0" defaultValue={v(rule?.fixed_usd ?? 0)} className="input num" /></div>
        <div><label className="label">{t.minFee}</label><input name="min_fee_usd" type="number" step="any" min="0" defaultValue={v(rule?.min_fee_usd)} className="input num" /></div>
        <div><label className="label">{t.maxFee}</label><input name="max_fee_usd" type="number" step="any" min="0" defaultValue={v(rule?.max_fee_usd)} className="input num" /></div>
        <div><label className="label">{t.amountFrom}</label><input name="amount_from_usd" type="number" step="any" min="0" defaultValue={v(rule?.amount_from_usd)} className="input num" /></div>
        <div><label className="label">{t.amountTo}</label><input name="amount_to_usd" type="number" step="any" min="0" defaultValue={v(rule?.amount_to_usd)} className="input num" /></div>
        <div className="sm:col-span-2"><label className="label">{t.note}</label><input name="note" defaultValue={rule?.note ?? ""} className="input" /></div>
      </div>
      <p className="mt-3 rounded-lg bg-surface p-2 text-xs text-ink-2">{t.formula}. {t.priorityNote}</p>
      <div className="mt-3 flex gap-2">
        <SubmitButton />
        {rule && <Link href="/commissions" className="btn-ghost">{t.cancel}</Link>}
      </div>
    </form>
  );
}
