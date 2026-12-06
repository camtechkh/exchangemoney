// ទម្រង់ផ្ទៃប្រព័ន្ធ (Appearance) — ពណ៌, ប៊ូតុង, ជ្រុង, របារចំហៀង, ទំហំអក្សរ

export const THEMES = {
  blue:   { name: "Blue",   c50: "#eef6ff", c100: "#d9eaff", c500: "#257de0", c600: "#1c69c4", c700: "#17549e" },
  teal:   { name: "Teal",   c50: "#e9f8f6", c100: "#c8eee8", c500: "#0e9f8e", c600: "#0b8577", c700: "#0a6a60" },
  green:  { name: "Green",  c50: "#ecf8ef", c100: "#d0efd8", c500: "#1f9d4c", c600: "#18823e", c700: "#146632" },
  purple: { name: "Purple", c50: "#f3f0ff", c100: "#e2dbff", c500: "#6a4ce2", c600: "#5838c7", c700: "#462ca0" },
  red:    { name: "Red",    c50: "#fdeeee", c100: "#f9d4d4", c500: "#d93b3b", c600: "#bb2d2d", c700: "#952424" },
  orange: { name: "Orange", c50: "#fff3eb", c100: "#ffe0cc", c500: "#e8681f", c600: "#c95516", c700: "#a14412" },
  navy:   { name: "Navy",   c50: "#eef1f8", c100: "#d6ddee", c500: "#2f4a8a", c600: "#253c73", c700: "#1b2d57" },
  slate:  { name: "Slate",  c50: "#f1f3f5", c100: "#dfe3e8", c500: "#475569", c600: "#334155", c700: "#1e293b" },
} as const;

export type ThemeKey = keyof typeof THEMES;
export type Sidebar = "brand" | "dark" | "light";
export type Radius = "square" | "normal" | "round";
export type ButtonSize = "compact" | "normal" | "large";
export type Appearance = { theme: ThemeKey; sidebar: Sidebar; radius: Radius; button: ButtonSize };

export const DEFAULT_APPEARANCE: Appearance = { theme: "blue", sidebar: "brand", radius: "normal", button: "normal" };

export function readAppearance(s: Record<string, string>): Appearance {
  const theme = (s.ui_theme in THEMES ? s.ui_theme : "blue") as ThemeKey;
  const sidebar = (["brand", "dark", "light"].includes(s.ui_sidebar) ? s.ui_sidebar : "brand") as Sidebar;
  const radius = (["square", "normal", "round"].includes(s.ui_radius) ? s.ui_radius : "normal") as Radius;
  const button = (["compact", "normal", "large"].includes(s.ui_button) ? s.ui_button : "normal") as ButtonSize;
  return { theme, sidebar, radius, button };
}

export const FONT_SCALES = { s: 0.92, m: 1, l: 1.1, xl: 1.2 } as const;
export type FontScale = keyof typeof FONT_SCALES;

export function themeCss(a: Appearance): string {
  const c = THEMES[a.theme];
  const radius = { square: ["4px", "6px"], normal: ["8px", "12px"], round: ["14px", "18px"] }[a.radius];
  const btn = { compact: ["0.35rem", "0.75rem"], normal: ["0.55rem", "1rem"], large: ["0.75rem", "1.35rem"] }[a.button];
  const sb = {
    brand: { bg: c.c700, fg: "#ffffff", muted: "rgba(255,255,255,.72)", hover: "rgba(255,255,255,.10)", act: "rgba(255,255,255,.16)", actFg: "#ffffff", line: "rgba(255,255,255,.16)", cta: "#ffffff", ctaFg: c.c700 },
    dark:  { bg: "#111827", fg: "#ffffff", muted: "rgba(255,255,255,.66)", hover: "rgba(255,255,255,.08)", act: c.c500, actFg: "#ffffff", line: "rgba(255,255,255,.12)", cta: c.c500, ctaFg: "#ffffff" },
    light: { bg: "#ffffff", fg: "#191919", muted: "#5f6368", hover: "#f3f4f6", act: c.c50, actFg: c.c700, line: "#e6e8eb", cta: c.c500, ctaFg: "#ffffff" },
  }[a.sidebar];
  return `html:root{--color-brand-50:${c.c50};--color-brand-100:${c.c100};--color-brand-500:${c.c500};--color-brand-600:${c.c600};--color-brand-700:${c.c700};` +
    `--ui-radius:${radius[0]};--card-radius:${radius[1]};--btn-py:${btn[0]};--btn-px:${btn[1]};` +
    `--sb-bg:${sb.bg};--sb-fg:${sb.fg};--sb-muted:${sb.muted};--sb-hover:${sb.hover};--sb-act:${sb.act};--sb-act-fg:${sb.actFg};--sb-line:${sb.line};--sb-cta:${sb.cta};--sb-cta-fg:${sb.ctaFg};}`;
}
