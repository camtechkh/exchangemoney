// ទម្រង់ផ្ទៃប្រព័ន្ធ (Appearance) — ពណ៌, ម៉ូតប៊ូតុង, ជ្រុង, ផ្ទៃខាងក្រោយ, កាត, របារម៉ឺនុយ, ទំហំអក្សរ

type Shades = { name: string; c50: string; c100: string; c500: string; c600: string; c700: string };

export const THEMES = {
  blue:    { name: "Blue",    c50: "#eef6ff", c100: "#d9eaff", c500: "#257de0", c600: "#1c69c4", c700: "#17549e" },
  sky:     { name: "Sky",     c50: "#ecf8fe", c100: "#cfeefc", c500: "#0ea5e9", c600: "#0b88c1", c700: "#086a97" },
  teal:    { name: "Teal",    c50: "#e9f8f6", c100: "#c8eee8", c500: "#0e9f8e", c600: "#0b8577", c700: "#0a6a60" },
  green:   { name: "Green",   c50: "#ecf8ef", c100: "#d0efd8", c500: "#1f9d4c", c600: "#18823e", c700: "#146632" },
  lime:    { name: "Olive",   c50: "#f4f8e9", c100: "#e3eec5", c500: "#5f8d14", c600: "#4d7310", c700: "#3b590c" },
  purple:  { name: "Purple",  c50: "#f3f0ff", c100: "#e2dbff", c500: "#6a4ce2", c600: "#5838c7", c700: "#462ca0" },
  pink:    { name: "Pink",    c50: "#fdf0f6", c100: "#fad6e7", c500: "#d6407f", c600: "#b8306a", c700: "#932555" },
  red:     { name: "Red",     c50: "#fdeeee", c100: "#f9d4d4", c500: "#d93b3b", c600: "#bb2d2d", c700: "#952424" },
  orange:  { name: "Orange",  c50: "#fff3eb", c100: "#ffe0cc", c500: "#e8681f", c600: "#c95516", c700: "#a14412" },
  gold:    { name: "Gold",    c50: "#fdf8e8", c100: "#f8ebc0", c500: "#b88a0b", c600: "#9a7309", c700: "#7a5b07" },
  brown:   { name: "Brown",   c50: "#f8f2ee", c100: "#ecdcd1", c500: "#8b5a3c", c600: "#744a31", c700: "#5c3a26" },
  navy:    { name: "Navy",    c50: "#eef1f8", c100: "#d6ddee", c500: "#2f4a8a", c600: "#253c73", c700: "#1b2d57" },
  slate:   { name: "Slate",   c50: "#f1f3f5", c100: "#dfe3e8", c500: "#475569", c600: "#334155", c700: "#1e293b" },
} satisfies Record<string, Shades>;

export type ThemeKey = keyof typeof THEMES | "custom";
export type Sidebar = "brand" | "dark" | "light";
export type Radius = "square" | "normal" | "round" | "pill";
export type ButtonSize = "compact" | "normal" | "large";
export type ButtonStyle = "solid" | "gradient" | "soft" | "outline" | "shadow";
export type Background = "gray" | "white" | "cool" | "warm";
export type CardStyle = "border" | "shadow" | "flat";

export type Appearance = {
  theme: ThemeKey; custom: string; sidebar: Sidebar; radius: Radius; button: ButtonSize;
  btnStyle: ButtonStyle; bg: Background; card: CardStyle;
};

export const DEFAULT_APPEARANCE: Appearance = {
  theme: "blue", custom: "#257de0", sidebar: "brand", radius: "normal", button: "normal", btnStyle: "solid", bg: "gray", card: "border",
};

const pick = <T extends string>(v: string | undefined, all: readonly T[], d: T): T => (all.includes(v as T) ? (v as T) : d);
const isHex = (s?: string) => !!s && /^#[0-9a-f]{6}$/i.test(s);

export function readAppearance(s: Record<string, string>): Appearance {
  return {
    theme: s.ui_theme === "custom" ? "custom" : pick(s.ui_theme, Object.keys(THEMES) as (keyof typeof THEMES)[], "blue"),
    custom: isHex(s.ui_custom_color) ? s.ui_custom_color : DEFAULT_APPEARANCE.custom,
    sidebar: pick(s.ui_sidebar, ["brand", "dark", "light"] as const, "brand"),
    radius: pick(s.ui_radius, ["square", "normal", "round", "pill"] as const, "normal"),
    button: pick(s.ui_button, ["compact", "normal", "large"] as const, "normal"),
    btnStyle: pick(s.ui_btn_style, ["solid", "gradient", "soft", "outline", "shadow"] as const, "solid"),
    bg: pick(s.ui_bg, ["gray", "white", "cool", "warm"] as const, "gray"),
    card: pick(s.ui_card, ["border", "shadow", "flat"] as const, "border"),
  };
}

export const APPEARANCE_KEYS = {
  ui_theme: [...Object.keys(THEMES), "custom"],
  ui_sidebar: ["brand", "dark", "light"],
  ui_radius: ["square", "normal", "round", "pill"],
  ui_button: ["compact", "normal", "large"],
  ui_btn_style: ["solid", "gradient", "soft", "outline", "shadow"],
  ui_bg: ["gray", "white", "cool", "warm"],
  ui_card: ["border", "shadow", "flat"],
} as const;

export const FONT_SCALES = { s: 0.92, m: 1, l: 1.12, xl: 1.25 } as const;
export type FontScale = keyof typeof FONT_SCALES;

/* ---- គណនាពណ៌ស្រាល/ងងឹតពីពណ៌ផ្ទាល់ខ្លួន ---- */
function mix(hex: string, with_: string, w: number) {
  const a = hex.match(/\w\w/g)!.map((x) => parseInt(x, 16));
  const b = with_.match(/\w\w/g)!.map((x) => parseInt(x, 16));
  return "#" + a.map((v, i) => Math.round(v * (1 - w) + b[i] * w).toString(16).padStart(2, "0")).join("");
}
export function shadesFrom(hex: string): Shades {
  return { name: "Custom", c50: mix(hex, "#ffffff", 0.92), c100: mix(hex, "#ffffff", 0.82), c500: hex, c600: mix(hex, "#000000", 0.15), c700: mix(hex, "#000000", 0.32) };
}

export function themeCss(a: Appearance): string {
  const c = a.theme === "custom" ? shadesFrom(a.custom) : THEMES[a.theme];
  const radius = { square: ["3px", "4px"], normal: ["8px", "12px"], round: ["14px", "18px"], pill: ["999px", "20px"] }[a.radius];
  const btn = { compact: ["0.4rem", "0.8rem"], normal: ["0.6rem", "1.1rem"], large: ["0.8rem", "1.45rem"] }[a.button];
  const bg = { gray: "#f6f7f9", white: "#ffffff", cool: mix(c.c500, "#ffffff", 0.95), warm: "#faf7f2" }[a.bg];
  const card = {
    border: "border:1px solid #e6e8eb;box-shadow:none",
    shadow: "border:1px solid rgba(0,0,0,.04);box-shadow:0 1px 2px rgba(16,24,40,.05),0 4px 14px rgba(16,24,40,.06)",
    flat: "border:1px solid transparent;box-shadow:none;background:#fff",
  }[a.card];
  const sb = {
    brand: { bg: c.c700, fg: "#ffffff", muted: "rgba(255,255,255,.75)", hover: "rgba(255,255,255,.10)", act: "rgba(255,255,255,.18)", actFg: "#ffffff", line: "rgba(255,255,255,.16)", cta: "#ffffff", ctaFg: c.c700 },
    dark:  { bg: "#111827", fg: "#ffffff", muted: "rgba(255,255,255,.7)", hover: "rgba(255,255,255,.08)", act: c.c500, actFg: "#ffffff", line: "rgba(255,255,255,.12)", cta: c.c500, ctaFg: "#ffffff" },
    light: { bg: "#ffffff", fg: "#191919", muted: "#4b5563", hover: "#f3f4f6", act: c.c50, actFg: c.c700, line: "#e6e8eb", cta: c.c500, ctaFg: "#ffffff" },
  }[a.sidebar];

  // ម៉ូតប៊ូតុងចម្បង
  const primary = {
    solid: `background:${c.c500};color:#fff;border:1px solid ${c.c500}`,
    gradient: `background:linear-gradient(135deg,${c.c500},${c.c700});color:#fff;border:1px solid transparent`,
    soft: `background:${c.c100};color:${c.c700};border:1px solid ${c.c100}`,
    outline: `background:#fff;color:${c.c600};border:2px solid ${c.c500}`,
    shadow: `background:${c.c500};color:#fff;border:1px solid ${c.c500};box-shadow:0 4px 12px ${mix(c.c500, "#ffffff", 0.45)}`,
  }[a.btnStyle];
  const primaryHover = {
    solid: `background:${c.c600};border-color:${c.c600}`,
    gradient: `filter:brightness(1.08)`,
    soft: `background:${mix(c.c500, "#ffffff", 0.7)}`,
    outline: `background:${c.c50}`,
    shadow: `background:${c.c600};box-shadow:0 6px 16px ${mix(c.c500, "#ffffff", 0.35)}`,
  }[a.btnStyle];

  return `html:root{--color-brand-50:${c.c50};--color-brand-100:${c.c100};--color-brand-500:${c.c500};--color-brand-600:${c.c600};--color-brand-700:${c.c700};` +
    `--color-surface:${bg};--ui-radius:${radius[0]};--card-radius:${radius[1]};--btn-py:${btn[0]};--btn-px:${btn[1]};` +
    `--sb-bg:${sb.bg};--sb-fg:${sb.fg};--sb-muted:${sb.muted};--sb-hover:${sb.hover};--sb-act:${sb.act};--sb-act-fg:${sb.actFg};--sb-line:${sb.line};--sb-cta:${sb.cta};--sb-cta-fg:${sb.ctaFg};}` +
    `html body .card{${card}}` +
    `html body .btn-primary{${primary}}html body .btn-primary:hover:not(:disabled){${primaryHover}}`;
}
