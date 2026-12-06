import Link from "next/link";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-lg font-bold lg:text-xl">{title}</h1>
        {subtitle && <p className="text-sm text-ink-2">{subtitle}</p>}
      </div>
      {children && <div className="no-print flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Stat({
  label, value, sub, delta, deltaLabel, tone,
}: { label: string; value: string; sub?: string; delta?: number | null; deltaLabel?: string; tone?: "in" | "out" | "profit" }) {
  const color = tone === "in" ? "text-in" : tone === "out" ? "text-out" : tone === "profit" ? "text-brand-600" : "text-ink";
  return (
    <div className="card p-3.5 lg:p-4">
      <div className="text-xs text-ink-2">{label}</div>
      <div className={`num mt-1 text-lg font-bold lg:text-2xl ${color}`}>{value}</div>
      {sub && <div className="num text-xs text-ink-2">{sub}</div>}
      {delta !== undefined && <Delta value={delta} label={deltaLabel} />}
    </div>
  );
}

export function Delta({ value, label }: { value: number | null; label?: string }) {
  if (value === null) return <div className="mt-1 text-xs text-ink-2">— {label}</div>;
  const up = value > 0.0001, down = value < -0.0001;
  const Icon = up ? TrendingUp : down ? TrendingDown : Minus;
  return (
    <div className={`num mt-1 flex flex-wrap items-center gap-x-1 text-xs ${up ? "text-in" : down ? "text-red-600" : "text-ink-2"}`}>
      <span className="flex items-center gap-1 whitespace-nowrap"><Icon size={14} /> {value > 0 ? "+" : ""}{value.toFixed(1)}%</span>
      {label && <span className="whitespace-nowrap text-ink-2">{label}</span>}
    </div>
  );
}

export function Empty({ text }: { text: string }) {
  return <div className="py-10 text-center text-sm text-ink-2">{text}</div>;
}

export function Pagination({ page, pages, total, base, params, t }: {
  page: number; pages: number; total: number; base: string; params: Record<string, string | undefined>;
  t: { prev: string; next: string; page: string; records: string };
}) {
  const mk = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
    sp.set("page", String(p));
    return `${base}?${sp.toString()}`;
  };
  return (
    <div className="no-print flex items-center justify-between gap-2 border-t border-line px-3 py-2.5 text-sm">
      <span className="text-ink-2">{total.toLocaleString()} {t.records}</span>
      <div className="flex items-center gap-2">
        {page > 1 ? <Link className="btn-ghost btn-sm" href={mk(page - 1)}>{t.prev}</Link> : <span className="btn-ghost btn-sm opacity-40">{t.prev}</span>}
        <span className="text-ink-2">{t.page} {page}/{Math.max(1, pages)}</span>
        {page < pages ? <Link className="btn-ghost btn-sm" href={mk(page + 1)}>{t.next}</Link> : <span className="btn-ghost btn-sm opacity-40">{t.next}</span>}
      </div>
    </div>
  );
}

export function TypeBadge({ type, t }: { type: string; t: { typeExchange: string; typeSend: string; typeReceive: string } }) {
  const map: Record<string, [string, string]> = {
    exchange: [t.typeExchange, "bg-violet-50 text-violet-700"],
    send: [t.typeSend, "bg-orange-50 text-orange-700"],
    receive: [t.typeReceive, "bg-emerald-50 text-emerald-700"],
  };
  const [label, cls] = map[type] || [type, "bg-gray-100"];
  return <span className={`badge ${cls}`}>{label}</span>;
}

export function StatusBadge({ status, t }: { status: string; t: { statusCompleted: string; statusPending: string; statusCancelled: string } }) {
  const map: Record<string, [string, string]> = {
    completed: [t.statusCompleted, "bg-emerald-50 text-emerald-700"],
    pending: [t.statusPending, "bg-amber-50 text-amber-700"],
    cancelled: [t.statusCancelled, "bg-gray-100 text-gray-500 line-through"],
  };
  const [label, cls] = map[status] || [status, "bg-gray-100"];
  return <span className={`badge ${cls}`}>{label}</span>;
}
