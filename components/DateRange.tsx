"use client";
import { useT } from "./I18nProvider";
import { presetRange, type Preset } from "@/lib/format";
import { useState } from "react";

export function DateRange({ from, to }: { from?: string; to?: string }) {
  const { t } = useT();
  const [f, setF] = useState(from ?? "");
  const [tt, setT] = useState(to ?? "");
  const presets: [Preset, string][] = [
    ["today", t.today], ["yesterday", t.yesterday], ["last7", t.last7], ["thisMonth", t.thisMonth],
    ["lastMonth", t.lastMonth], ["last30", t.last30], ["thisYear", t.thisYear],
  ];
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <input type="date" name="from" value={f} onChange={(e) => setF(e.target.value)} className="input" aria-label={t.from} />
        <input type="date" name="to" value={tt} onChange={(e) => setT(e.target.value)} className="input" aria-label={t.to} />
      </div>
      <div className="flex flex-wrap gap-1">
        {presets.map(([p, l]) => {
          const [a, b] = presetRange(p);
          const on = a === f && b === tt;
          return (
            <button key={p} type="button" onClick={() => { setF(a); setT(b); }}
              className={`rounded-full border px-2.5 py-0.5 text-xs ${on ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line text-ink-2 hover:bg-surface"}`}>
              {l}
            </button>
          );
        })}
      </div>
    </div>
  );
}
