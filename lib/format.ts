export function fmtNum(n: number | null | undefined, d = 2) {
  const v = Number(n ?? 0);
  return v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
}

export function fmtMoney(n: number | null | undefined, code: string, decimals?: number) {
  const d = decimals ?? (["KHR", "VND", "KRW", "JPY", "LAK", "IDR"].includes(code) ? 0 : 2);
  return `${fmtNum(n, d)} ${code}`;
}

export function fmtUsd(n: number | null | undefined) {
  const v = Number(n ?? 0);
  return (v < 0 ? "-$" : "$") + fmtNum(Math.abs(v), 2);
}

export function fmtRate(n: number | null | undefined) {
  const v = Number(n ?? 0);
  if (v === 0) return "0";
  const d = v >= 100 ? 2 : v >= 1 ? 4 : 8;
  return v.toLocaleString("en-US", { maximumFractionDigits: d });
}

export function pct(cur: number, prev: number): number | null {
  if (!prev) return cur ? null : 0;
  return ((cur - prev) / Math.abs(prev)) * 100;
}

/** ថ្ងៃខែបច្ចុប្បន្ន តាមម៉ោងកម្ពុជា (UTC+7) */
export const TZ = "Asia/Phnom_Penh";

export function todayStr(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function nowTimeStr(): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
}

export function addDays(d: string, n: number): string {
  const dt = new Date(d + "T00:00:00Z");
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((new Date(b + "T00:00:00Z").getTime() - new Date(a + "T00:00:00Z").getTime()) / 86400000);
}

export function monthStart(d: string) {
  return d.slice(0, 8) + "01";
}

export function monthEnd(d: string) {
  const dt = new Date(d.slice(0, 8) + "01T00:00:00Z");
  dt.setUTCMonth(dt.getUTCMonth() + 1);
  dt.setUTCDate(0);
  return dt.toISOString().slice(0, 10);
}

export function isDate(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

export type Preset = "today" | "yesterday" | "last7" | "last30" | "thisMonth" | "lastMonth" | "thisYear";

export function presetRange(p: Preset): [string, string] {
  const t = todayStr();
  switch (p) {
    case "today": return [t, t];
    case "yesterday": return [addDays(t, -1), addDays(t, -1)];
    case "last7": return [addDays(t, -6), t];
    case "last30": return [addDays(t, -29), t];
    case "thisMonth": return [monthStart(t), t];
    case "lastMonth": {
      const lm = addDays(monthStart(t), -1);
      return [monthStart(lm), lm];
    }
    case "thisYear": return [t.slice(0, 4) + "-01-01", t];
  }
}

export function csvEscape(v: unknown) {
  const s = v == null ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
