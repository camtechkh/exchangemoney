"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { useT } from "@/components/I18nProvider";
import { SubmitButton } from "@/components/forms";
import { THEMES, FONT_SCALES, themeCss, type Appearance, type FontScale } from "@/lib/theme";
import { saveAppearance } from "./actions";

function Choice<T extends string>({ name, value, options, onChange }: { name: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([v, l]) => (
        <label key={v} className={`btn-ghost cursor-pointer ${value === v ? "!border-brand-500 !bg-brand-50 text-brand-700" : ""}`}>
          <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} className="sr-only" />
          {value === v && <Check size={14} />} {l}
        </label>
      ))}
    </div>
  );
}

export function AppearanceForm({ initial }: { initial: Appearance }) {
  const { t } = useT();
  const [a, setA] = useState<Appearance>(initial);
  const set = <K extends keyof Appearance>(k: K, v: Appearance[K]) => {
    const next = { ...a, [k]: v };
    setA(next);
    // មើលជាមុនភ្លាមៗ
    const el = document.getElementById("appearance");
    if (el) el.innerHTML = themeCss(next);
  };
  return (
    <form action={saveAppearance} className="card space-y-4 p-4">
      <div>
        <h2 className="font-semibold">{t.appearance}</h2>
        <p className="text-xs text-ink-2">{t.appearanceHint}</p>
      </div>
      <div>
        <div className="label">{t.themeColor}</div>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(THEMES) as (keyof typeof THEMES)[]).map((k) => (
            <label key={k} title={THEMES[k].name} className="cursor-pointer">
              <input type="radio" name="ui_theme" value={k} checked={a.theme === k} onChange={() => set("theme", k)} className="sr-only" />
              <span className={`grid size-10 place-items-center rounded-full text-white ring-offset-2 ${a.theme === k ? "ring-2 ring-ink" : ""}`} style={{ background: THEMES[k].c500 }}>
                {a.theme === k && <Check size={18} />}
              </span>
            </label>
          ))}
        </div>
      </div>
      <div>
        <div className="label">{t.sidebarStyle}</div>
        <Choice name="ui_sidebar" value={a.sidebar} onChange={(v) => set("sidebar", v)} options={[["brand", t.sbBrand], ["dark", t.sbDark], ["light", t.sbLight]]} />
      </div>
      <div>
        <div className="label">{t.corner}</div>
        <Choice name="ui_radius" value={a.radius} onChange={(v) => set("radius", v)} options={[["square", t.rSquare], ["normal", t.rNormal], ["round", t.rRound]]} />
      </div>
      <div>
        <div className="label">{t.buttonSize}</div>
        <Choice name="ui_button" value={a.button} onChange={(v) => set("button", v)} options={[["compact", t.bCompact], ["normal", t.bNormal], ["large", t.bLarge]]} />
      </div>
      <div className="rounded-xl border border-dashed border-line p-3">
        <div className="mb-2 text-xs text-ink-2">{t.preview}</div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="btn-primary">{t.save}</span>
          <span className="btn-ghost">{t.cancel}</span>
          <input className="input max-w-40" placeholder={t.amount} readOnly />
          <span className="badge bg-brand-50 text-brand-700">{t.active}</span>
        </div>
      </div>
      <SubmitButton />
    </form>
  );
}

export function FontSizeForm({ current }: { current: FontScale }) {
  const { t } = useT();
  const router = useRouter();
  const [v, setV] = useState<FontScale>(current);
  const labels: Record<FontScale, string> = { s: t.fsS, m: t.fsM, l: t.fsL, xl: t.fsXL };
  function pick(k: FontScale) {
    setV(k);
    document.cookie = `fs=${k}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.style.setProperty("--fs", String(FONT_SCALES[k]));
    router.refresh();
  }
  return (
    <div className="card space-y-3 p-4">
      <div>
        <h2 className="font-semibold">{t.fontSize}</h2>
        <p className="text-xs text-ink-2">{t.fontSizeHint}</p>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {(Object.keys(FONT_SCALES) as FontScale[]).map((k) => (
          <button key={k} type="button" onClick={() => pick(k)}
            className={`btn-ghost flex-col !py-3 ${v === k ? "!border-brand-500 !bg-brand-50 text-brand-700" : ""}`}>
            <span style={{ fontSize: `${FONT_SCALES[k] * 1.1}rem` }} className="font-bold leading-none">ក</span>
            <span className="text-xs">{labels[k]}</span>
          </button>
        ))}
      </div>
      <p className="rounded-lg bg-surface p-3 text-base">{t.sampleText}</p>
    </div>
  );
}
