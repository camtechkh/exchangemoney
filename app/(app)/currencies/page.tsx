import { RefreshCw } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getT } from "@/lib/i18n-server";
import { q } from "@/lib/db";
import { getSettings } from "@/lib/data";
import { PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/forms";
import { addCurrency, syncRatesAction } from "./actions";
import { CurrencyTable } from "./CurrencyTable";

export default async function CurrenciesPage({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string; synced?: string; src?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const [{ t }, cur, st] = await Promise.all([
    getT(),
    q<{ code: string; name_kh: string; name_en: string; symbol: string; rate_per_usd: number; decimals: number; active: boolean; sort_order: number; updated_at: string; rate_locked: boolean; rate_source: string }>(
      "SELECT code, name_kh, name_en, symbol, rate_per_usd, decimals, active, sort_order, updated_at::text, rate_locked, rate_source FROM currencies ORDER BY sort_order, code"),
    getSettings(),
  ]);
  const last = st.rates_synced_at ? new Date(st.rates_synced_at).toLocaleString("en-GB", { timeZone: "Asia/Phnom_Penh" }) : "—";
  return (
    <>
      <PageHeader title={t.currencies} subtitle={t.rateHint} />
      {sp.ok && <div className="mb-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{t.saved}</div>}
      {sp.synced && <div className="mb-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{t.syncOk}: {sp.synced} · {t.source}: {sp.src}</div>}
      {sp.err === "sync" && <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{t.syncFail}</div>}
      {sp.err === "used" && <div className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{t.cannotDeleteUsed}</div>}

      <div className="card mb-4 flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="max-w-2xl text-sm">
          <div className="font-semibold">{t.syncRates}</div>
          <p className="text-ink-2">{t.syncHint}</p>
          <p className="mt-1 text-xs text-ink-2">{t.lastSync}: {last} · {t.source}: {st.rates_source || "—"}</p>
        </div>
        <form action={syncRatesAction} className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="scope" value="all" className="size-4" /> {t.syncAllNote}</label>
          <SubmitButton><RefreshCw size={16} /> {t.syncRates}</SubmitButton>
        </form>
      </div>

      <CurrencyTable rows={cur} />

      <form action={addCurrency} className="card mt-4 grid gap-3 p-4 sm:grid-cols-3 lg:grid-cols-7">
        <h2 className="font-semibold sm:col-span-3 lg:col-span-7">{t.newCurrency}</h2>
        <div><label className="label">{t.code}</label><input name="code" className="input uppercase" maxLength={6} required placeholder="XYZ" /></div>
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
