"use client";
import { useMemo, useState } from "react";
import { DataTable } from "@/components/DataTable";
import { Lock, Search } from "lucide-react";
import { useT } from "@/components/I18nProvider";
import { SubmitButton } from "@/components/forms";
import { fmtRate } from "@/lib/format";
import { saveCurrencies } from "./actions";

type C = {
  code: string; name_kh: string; name_en: string; symbol: string; rate_per_usd: number; decimals: number;
  active: boolean; sort_order: number; updated_at: string; rate_locked: boolean; rate_source: string;
};

export function CurrencyTable({ rows }: { rows: C[] }) {
  const { t, lang } = useT();
  const [q, setQ] = useState("");
  const [usedOnly, setUsedOnly] = useState(false);
  const [active, setActive] = useState<Record<string, boolean>>(() => Object.fromEntries(rows.map((r) => [r.code, r.active])));
  const khr = rows.find((r) => r.code === "KHR");
  const count = Object.values(active).filter(Boolean).length;
  const visible = useMemo(() => {
    const k = q.trim().toLowerCase();
    return new Set(rows.filter((r) =>
      (!usedOnly || active[r.code]) &&
      (!k || r.code.toLowerCase().includes(k) || r.name_en.toLowerCase().includes(k) || r.name_kh.includes(k))
    ).map((r) => r.code));
  }, [q, usedOnly, rows, active]);
  // រូបិយប័ណ្ណដែលប្រើ នៅខាងលើ
  const sorted = useMemo(() => [...rows].sort((a, b) => Number(b.active) - Number(a.active) || a.sort_order - b.sort_order), [rows]);

  return (
    <form action={saveCurrencies} className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
        <div className="relative min-w-48 flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-2" />
          <input value={q} onChange={(e) => setQ(e.target.value)} className="input pl-9" placeholder={`${t.search} (USD, Baht, រៀល...)`} />
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={usedOnly} onChange={(e) => setUsedOnly(e.target.checked)} className="size-4" /> {t.showUsedOnly}</label>
        <span className="badge bg-brand-50 text-brand-700">{t.selected}: {count} / {rows.length}</span>
        <SubmitButton>{t.save}</SubmitButton>
      </div>
      <DataTable title={t.currencies}><div className="max-h-[70vh] overflow-auto">
        <table className="w-full">
          <thead className="sticky top-0 z-10"><tr>
            <th className="th text-center">{t.useInSystem}</th><th className="th">{t.code}</th><th className="th">{t.nameKh}</th><th className="th">{t.nameEn}</th>
            <th className="th">{t.symbol}</th><th className="th">{t.ratePerUsd}</th><th className="th" title={t.lockHint}><Lock size={13} className="inline" /> {t.lockRate}</th>
            <th className="th">1 → KHR</th><th className="th">{t.decimals}</th><th className="th">#</th><th className="th">{t.source} · {t.lastUpdated}</th>
          </tr></thead>
          <tbody>
            {sorted.map((c) => (
              <tr key={c.code} className={`${visible.has(c.code) ? "" : "hidden"} ${active[c.code] ? "bg-brand-50/40" : ""}`}>
                <td className="td text-center">
                  <input type="checkbox" name={`active_${c.code}`} checked={!!active[c.code]} disabled={c.code === "USD"}
                    onChange={(e) => setActive((s) => ({ ...s, [c.code]: e.target.checked }))} className="size-5 accent-[var(--color-brand-500)]" />
                </td>
                <td className="td font-mono font-semibold">{c.code}<input type="hidden" name="code" value={c.code} /></td>
                <td className="td"><input name={`name_kh_${c.code}`} defaultValue={c.name_kh} className="input min-w-32" /></td>
                <td className="td"><input name={`name_en_${c.code}`} defaultValue={c.name_en} className="input min-w-40" /></td>
                <td className="td"><input name={`symbol_${c.code}`} defaultValue={c.symbol} className="input w-16" /></td>
                <td className="td">
                  {c.code === "USD" ? <><input type="hidden" name="rate_USD" value="1" /><span className="num font-semibold">1</span></> :
                    <input name={`rate_${c.code}`} type="number" step="any" min="0" defaultValue={c.rate_per_usd} className="input num w-36 font-semibold" />}
                </td>
                <td className="td text-center">{c.code !== "USD" && <input type="checkbox" name={`lock_${c.code}`} defaultChecked={c.rate_locked} className="size-4" />}</td>
                <td className="td num text-xs text-ink-2">{khr ? fmtRate(khr.rate_per_usd / c.rate_per_usd) : "—"}</td>
                <td className="td"><input name={`decimals_${c.code}`} type="number" min="0" max="8" defaultValue={c.decimals} className="input w-16" /></td>
                <td className="td"><input name={`sort_${c.code}`} type="number" defaultValue={c.sort_order} className="input w-16" /></td>
                <td className="td text-xs text-ink-2">{c.rate_source || "—"}<div>{new Date(c.updated_at).toLocaleString(lang === "kh" ? "en-GB" : "en-GB", { timeZone: "Asia/Phnom_Penh" })}</div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div></DataTable>
      <div className="border-t border-line p-3"><SubmitButton>{t.save}</SubmitButton></div>
    </form>
  );
}
