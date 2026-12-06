"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Palette, RotateCcw } from "lucide-react";
import { useT } from "@/components/I18nProvider";
import { SubmitButton } from "@/components/forms";
import { THEMES, FONT_SCALES, themeCss, shadesFrom, type Appearance, type FontScale, type ThemeKey } from "@/lib/theme";
import { saveAppearance } from "./actions";

function Choice<T extends string>({ name, value, options, onChange, render }: {
  name: string; value: T; options: [T, string][]; onChange: (v: T) => void; render?: (v: T, label: string) => React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([v, l]) => (
        <label key={v} className={`flex cursor-pointer items-center gap-2 rounded-[var(--ui-radius)] border-2 px-3 py-2 text-sm ${value === v ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line bg-white hover:bg-surface"}`}>
          <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} className="sr-only" />
          {render ? render(v, l) : <>{value === v && <Check size={15} />} {l}</>}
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
    const el = document.getElementById("appearance");
    if (el) el.innerHTML = themeCss(next); // មើលជាមុនភ្លាមៗ
  };
  const c = a.theme === "custom" ? shadesFrom(a.custom) : THEMES[a.theme];
  const btnSample = (style: string) => {
    const base = "inline-block rounded-[var(--ui-radius)] px-3 py-1 text-xs font-semibold";
    const st: Record<string, React.CSSProperties> = {
      solid: { background: c.c500, color: "#fff" },
      gradient: { background: `linear-gradient(135deg,${c.c500},${c.c700})`, color: "#fff" },
      soft: { background: c.c100, color: c.c700 },
      outline: { background: "#fff", color: c.c600, border: `2px solid ${c.c500}` },
      shadow: { background: c.c500, color: "#fff", boxShadow: `0 4px 10px ${c.c100}` },
    };
    return <span className={base} style={st[style]}>{t.save}</span>;
  };

  return (
    <form action={saveAppearance} className="card space-y-5 p-4 lg:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold"><Palette size={20} /> {t.appearance}</h2>
          <p className="text-sm text-ink-2">{t.appearanceHint}</p>
        </div>
        <SubmitButton className="btn-ghost" name="intent" value="reset"><RotateCcw size={15} /> {t.resetDefault}</SubmitButton>
      </div>

      <div>
        <div className="label">{t.themeColor}</div>
        <div className="flex flex-wrap items-center gap-2.5">
          {(Object.keys(THEMES) as (keyof typeof THEMES)[]).map((k) => (
            <label key={k} title={THEMES[k].name} className="cursor-pointer">
              <input type="radio" name="ui_theme" value={k} checked={a.theme === k} onChange={() => set("theme", k as ThemeKey)} className="sr-only" />
              <span className={`grid size-11 place-items-center rounded-full text-white ring-offset-2 ${a.theme === k ? "ring-[3px] ring-ink" : ""}`} style={{ background: THEMES[k].c500 }}>
                {a.theme === k && <Check size={20} />}
              </span>
            </label>
          ))}
          <label className={`flex cursor-pointer items-center gap-2 rounded-full border-2 py-1 pl-1 pr-3 ${a.theme === "custom" ? "border-ink" : "border-line"}`}>
            <input type="radio" name="ui_theme" value="custom" checked={a.theme === "custom"} onChange={() => set("theme", "custom")} className="sr-only" />
            <input type="color" name="ui_custom_color" value={a.custom}
              onChange={(e) => { const v = e.target.value; const next = { ...a, custom: v, theme: "custom" as ThemeKey }; setA(next); const el = document.getElementById("appearance"); if (el) el.innerHTML = themeCss(next); }}
              className="size-9 cursor-pointer rounded-full border-0 bg-transparent p-0" />
            <span className="text-sm">{t.customColor}</span>
          </label>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <div className="label">{t.buttonStyle}</div>
          <Choice name="ui_btn_style" value={a.btnStyle} onChange={(v) => set("btnStyle", v)}
            options={[["solid", t.bsSolid], ["gradient", t.bsGradient], ["soft", t.bsSoft], ["outline", t.bsOutline], ["shadow", t.bsShadow]]}
            render={(v, l) => <span className="flex flex-col items-center gap-1">{btnSample(v)}<span className="text-xs">{l}</span></span>} />
        </div>
        <div>
          <div className="label">{t.corner}</div>
          <Choice name="ui_radius" value={a.radius} onChange={(v) => set("radius", v)}
            options={[["square", t.rSquare], ["normal", t.rNormal], ["round", t.rRound], ["pill", t.rPill]]}
            render={(v, l) => <span className="flex items-center gap-2"><span className="inline-block h-5 w-8 border-2 border-current" style={{ borderRadius: { square: 2, normal: 6, round: 10, pill: 99 }[v] }} />{l}</span>} />
        </div>
        <div>
          <div className="label">{t.buttonSize}</div>
          <Choice name="ui_button" value={a.button} onChange={(v) => set("button", v)} options={[["compact", t.bCompact], ["normal", t.bNormal], ["large", t.bLarge]]} />
        </div>
        <div>
          <div className="label">{t.sidebarStyle}</div>
          <Choice name="ui_sidebar" value={a.sidebar} onChange={(v) => set("sidebar", v)} options={[["brand", t.sbBrand], ["dark", t.sbDark], ["light", t.sbLight]]}
            render={(v, l) => <span className="flex items-center gap-2"><span className="inline-block h-5 w-4 rounded-sm border border-line" style={{ background: v === "brand" ? c.c700 : v === "dark" ? "#111827" : "#fff" }} />{l}</span>} />
        </div>
        <div>
          <div className="label">{t.background}</div>
          <Choice name="ui_bg" value={a.bg} onChange={(v) => set("bg", v)} options={[["gray", t.bgGray], ["white", t.bgWhite], ["cool", t.bgCool], ["warm", t.bgWarm]]} />
        </div>
        <div>
          <div className="label">{t.cardStyle}</div>
          <Choice name="ui_card" value={a.card} onChange={(v) => set("card", v)} options={[["border", t.cardBorder], ["shadow", t.cardShadow], ["flat", t.cardFlat]]} />
        </div>
      </div>

      <div className="rounded-xl border border-dashed border-line bg-surface p-3">
        <div className="mb-2 text-sm text-ink-2">{t.preview}</div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="btn-primary">{t.save}</span>
          <span className="btn-ghost">{t.cancel}</span>
          <span className="btn-danger">{t.delete}</span>
          <input className="input max-w-44" placeholder={t.amount} readOnly />
          <span className="badge bg-brand-50 text-brand-700">{t.active}</span>
        </div>
        <div className="card mt-3 p-3 text-sm">{t.sampleText}</div>
      </div>
      <SubmitButton className="btn-primary px-8">{t.save}</SubmitButton>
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
        <h2 className="text-lg font-semibold">{t.fontSize}</h2>
        <p className="text-sm text-ink-2">{t.fontSizeHint}</p>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {(Object.keys(FONT_SCALES) as FontScale[]).map((k) => (
          <button key={k} type="button" onClick={() => pick(k)}
            className={`btn-ghost flex-col !py-3 ${v === k ? "!border-brand-500 !bg-brand-50 text-brand-700" : ""}`}>
            <span style={{ fontSize: `${FONT_SCALES[k] * 1.2}rem` }} className="font-bold leading-none">ក</span>
            <span className="text-xs">{labels[k]}</span>
          </button>
        ))}
      </div>
      <p className="rounded-lg bg-surface p-3 text-base">{t.sampleText}</p>
    </div>
  );
}
