"use client";
import { useActionState } from "react";
import Link from "next/link";
import { saveAgent } from "./actions";
import { useT } from "@/components/I18nProvider";
import { SubmitButton } from "@/components/forms";

type Country = { code: string; name_kh: string; name_en: string };
export type AgentRow = {
  id?: number; code?: string; kind?: string; scope?: string; full_name?: string; gender?: string; phone?: string; phone2?: string;
  email?: string; id_type?: string; id_number?: string; address?: string; city?: string; country_code?: string | null;
  bank_name?: string; bank_account?: string; note?: string; active?: boolean;
};

export function AgentForm({ agent, countries }: { agent?: AgentRow; countries: Country[] }) {
  const { t, lang } = useT();
  const [state, action] = useActionState(saveAgent, undefined);
  const a = agent || {};
  const F = ({ name, label, type = "text", req, ph }: { name: keyof AgentRow; label: string; type?: string; req?: boolean; ph?: string }) => (
    <div>
      <label className="label">{label}{req && <span className="text-red-500"> *</span>}</label>
      <input name={name} type={type} className="input" defaultValue={(a[name] as string) ?? ""} required={req} placeholder={ph} />
    </div>
  );
  return (
    <form action={action} className="card p-4 lg:p-5">
      {a.id && <input type="hidden" name="id" value={a.id} />}
      <input type="hidden" name="active_present" value="1" />
      <div className="space-y-6 pt-2">
      <fieldset className="fieldset">
        <legend className="legend-title">{t.secPersonal}</legend>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="label">{t.agentCode}</label>
            <input name="code" className="input uppercase" defaultValue={a.code ?? ""} placeholder={t.codeAuto} />
            {state?.error === "dup" && <p className="mt-1 text-xs text-red-600">{t.codeExists}</p>}
          </div>
          <F name="full_name" label={t.fullName} req />
          <div>
            <label className="label">{t.gender}</label>
            <select name="gender" className="input" defaultValue={a.gender ?? ""}>
              <option value="">—</option>
              <option value="M">{t.male}</option>
              <option value="F">{t.female}</option>
              <option value="O">{t.other}</option>
            </select>
          </div>
          <div>
            <label className="label">{t.kind}</label>
            <select name="kind" className="input" defaultValue={a.kind ?? "agent"}>
              <option value="agent">{t.kindAgent}</option>
              <option value="customer">{t.kindCustomer}</option>
            </select>
          </div>
          <div>
            <label className="label">{t.scope}</label>
            <select name="scope" className="input" defaultValue={a.scope ?? "local"}>
              <option value="local">{t.scopeLocal}</option>
              <option value="international">{t.scopeIntl}</option>
            </select>
          </div>
          <F name="id_type" label={t.idType} ph="ID / Passport" />
          <F name="id_number" label={t.idNumber} />
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input type="checkbox" name="active" defaultChecked={a.active ?? true} className="size-4" /> {t.active}
          </label>
        </div>
      </fieldset>
      <fieldset className="fieldset">
        <legend className="legend-title">{t.secContact}</legend>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <F name="phone" label={t.phone} type="tel" />
          <F name="phone2" label={t.phone2} type="tel" />
          <F name="email" label={t.email} type="email" />
          <div>
            <label className="label">{t.country}</label>
            <select name="country_code" className="input" defaultValue={a.country_code ?? "KH"}>
              <option value="">—</option>
              {countries.map((c) => (
                <option key={c.code} value={c.code}>{c.code} · {lang === "kh" ? c.name_kh || c.name_en : c.name_en}</option>
              ))}
            </select>
          </div>
          <F name="city" label={t.city} />
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="label">{t.address}</label>
            <input name="address" className="input" defaultValue={a.address ?? ""} />
          </div>
        </div>
      </fieldset>
      <fieldset className="fieldset">
        <legend className="legend-title">{t.secBank}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <F name="bank_name" label={t.bankName} />
          <F name="bank_account" label={t.bankAccount} />
          <div className="sm:col-span-2">
            <label className="label">{t.note}</label>
            <textarea name="note" rows={2} className="input" defaultValue={a.note ?? ""} />
          </div>
        </div>
      </fieldset>
      </div>
      <div className="mt-4 flex gap-2">
        <SubmitButton />
        <Link href={a.id ? `/agents/${a.id}` : "/agents"} className="btn-ghost">{t.cancel}</Link>
      </div>
    </form>
  );
}
