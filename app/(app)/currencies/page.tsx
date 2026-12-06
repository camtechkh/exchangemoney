import { requireAdmin } from "@/lib/auth";
import { getT } from "@/lib/i18n-server";
import { getCurrencies } from "@/lib/data";
import { fmtRate } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import { SubmitButton, DeleteButton } from "@/components/forms";
import { saveCurrencies, addCurrency, deleteCurrency } from "./actions";

export default async function CurrenciesPage({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const [{ t }, cur] = await Promise.all([getT(), getCurrencies()]);
  const khr = cur.find((c) => c.code === "KHR");
  return (
    <>
      <PageHeader title={t.currencies} subtitle={t.rateHint} />
      {sp.ok && <div className="mb-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{t.saved}</div>}
      {sp.err === "used" && <div className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{t.cannotDeleteUsed}</div>}

      <form action={saveCurrencies} className="card mb-4 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr>
              <th className="th">{t.code}</th><th className="th">{t.nameKh}</th><th className="th">{t.nameEn}</th><th className="th">{t.symbol}</th>
              <th className="th">{t.ratePerUsd}</th><th className="th">1 {"→"} KHR</th><th className="th">{t.decimals}</th><th className="th">#</th>
              <th className="th">{t.active}</th><th className="th">{t.lastUpdated}</th><th className="th"></th>
            </tr></thead>
            <tbody>
              {cur.map((c) => (
                <tr key={c.code}>
                  <td className="td font-mono font-semibold">{c.code}<input type="hidden" name="code" value={c.code} /></td>
                  <td className="td"><input name={`name_kh_${c.code}`} defaultValue={c.name_kh} className="input min-w-28" /></td>
                  <td className="td"><input name={`name_en_${c.code}`} defaultValue={c.name_en} className="input min-w-32" /></td>
                  <td className="td"><input name={`symbol_${c.code}`} defaultValue={c.symbol} className="input w-16" /></td>
                  <td className="td"><input name={`rate_${c.code}`} type="number" step="any" min="0" defaultValue={c.rate_per_usd} className="input num w-32 font-semibold" disabled={c.code === "USD"} />
                    {c.code === "USD" && <input type="hidden" name="rate_USD" value="1" />}</td>
                  <td className="td num text-xs text-ink-2">{khr ? fmtRate(khr.rate_per_usd / c.rate_per_usd) : "—"}</td>
                  <td className="td"><input name={`decimals_${c.code}`} type="number" min="0" max="8" defaultValue={c.decimals} className="input w-16" /></td>
                  <td className="td"><input name={`sort_${c.code}`} type="number" defaultValue={c.sort_order} className="input w-16" /></td>
                  <td className="td text-center"><input type="checkbox" name={`active_${c.code}`} defaultChecked={c.active} className="size-4" /></td>
                  <td className="td text-xs text-ink-2">{new Date(c.updated_at).toLocaleString("en-GB", { timeZone: "Asia/Phnom_Penh" })}</td>
                  <td className="td">{c.code !== "USD" && <DeleteButton action={deleteCurrency} id={c.code} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-line p-3"><SubmitButton>{t.updateRates}</SubmitButton></div>
      </form>

      <form action={addCurrency} className="card grid gap-3 p-4 sm:grid-cols-3 lg:grid-cols-7">
        <h2 className="font-semibold sm:col-span-3 lg:col-span-7">{t.newCurrency}</h2>
        <div><label className="label">{t.code}</label><input name="code" className="input uppercase" maxLength={6} required placeholder="PHP" /></div>
        <div><label className="label">{t.nameKh}</label><input name="name_kh" className="input" /></div>
        <div><label className="label">{t.nameEn}</label><input name="name_en" className="input" /></div>
        <div><label className="label">{t.symbol}</label><input name="symbol" className="input" /></div>
        <div><label className="label">{t.ratePerUsd}</label><input name="rate_per_usd" type="number" step="any" min="0" className="input" required /></div>
        <div><label className="label">{t.decimals}</label><input name="decimals" type="number" min="0" max="8" defaultValue={2} className="input" /></div>
        <div className="self-end"><SubmitButton className="btn-primary w-full">{t.add}</SubmitButton></div>
      </form>
    </>
  );
}
