import { requireAdmin } from "@/lib/auth";
import { DataTable } from "@/components/DataTable";
import { getT } from "@/lib/i18n-server";
import { getCountries, getCurrencies, getRegions } from "@/lib/data";
import { q } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { SubmitButton, DeleteInFormButton } from "@/components/forms";
import { saveCountries, addCountry, deleteCountry } from "./actions";

export default async function CountriesPage({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const [{ t }, countries, cur, regions, counts] = await Promise.all([
    getT(), getCountries(), getCurrencies(), getRegions(),
    q<{ country_code: string; n: number }>("SELECT country_code, count(*)::int n FROM agents GROUP BY country_code"),
  ]);
  const cnt = Object.fromEntries(counts.map((c) => [c.country_code, c.n]));
  return (
    <>
      <PageHeader title={t.countries} />
      {sp.ok && <div className="mb-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{t.saved}</div>}
      {sp.err === "used" && <div className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{t.cannotDeleteUsed}</div>}
      <datalist id="regions">{regions.map((r) => <option key={r} value={r} />)}</datalist>
      <form action={saveCountries} className="card mb-4 overflow-hidden">
        <DataTable title={t.countries}><div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr>
              <th className="th">{t.code}</th><th className="th">{t.nameKh}</th><th className="th">{t.nameEn}</th><th className="th">{t.region}</th>
              <th className="th">{t.currency}</th><th className="th">{t.agentsShort}</th><th className="th">{t.active}</th><th className="th"></th>
            </tr></thead>
            <tbody>
              {countries.map((c) => (
                <tr key={c.code}>
                  <td className="td font-mono font-semibold">{c.code}<input type="hidden" name="code" value={c.code} /></td>
                  <td className="td"><input name={`name_kh_${c.code}`} defaultValue={c.name_kh} className="input min-w-28" /></td>
                  <td className="td"><input name={`name_en_${c.code}`} defaultValue={c.name_en} className="input min-w-32" /></td>
                  <td className="td"><input name={`region_${c.code}`} defaultValue={c.region} list="regions" className="input min-w-28" /></td>
                  <td className="td">
                    <select name={`cur_${c.code}`} defaultValue={c.currency_code ?? ""} className="input w-24">
                      <option value="">—</option>
                      {cur.map((x) => <option key={x.code} value={x.code}>{x.code}</option>)}
                    </select>
                  </td>
                  <td className="td num text-center">{cnt[c.code] ?? 0}</td>
                  <td className="td text-center"><input type="checkbox" name={`active_${c.code}`} defaultChecked={c.active} className="size-4" /></td>
                  <td className="td"><DeleteInFormButton action={deleteCountry} id={c.code} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div></DataTable>
        <div className="border-t border-line p-3"><SubmitButton /></div>
      </form>
      <form action={addCountry} className="card grid gap-3 p-4 sm:grid-cols-3 lg:grid-cols-6">
        <h2 className="font-semibold sm:col-span-3 lg:col-span-6">{t.newCountry}</h2>
        <div><label className="label">{t.code} (ISO)</label><input name="code" className="input uppercase" maxLength={3} required placeholder="PH" /></div>
        <div><label className="label">{t.nameKh}</label><input name="name_kh" className="input" /></div>
        <div><label className="label">{t.nameEn}</label><input name="name_en" className="input" required /></div>
        <div><label className="label">{t.region}</label><input name="region" list="regions" className="input" /></div>
        <div><label className="label">{t.currency}</label>
          <select name="currency_code" className="input"><option value="">—</option>{cur.map((x) => <option key={x.code} value={x.code}>{x.code}</option>)}</select></div>
        <div className="self-end"><SubmitButton className="btn-primary w-full">{t.add}</SubmitButton></div>
      </form>
    </>
  );
}
