"use client";
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";


type Series = { key: string; label: string; color: string; dashed?: boolean; stack?: string };

const compact = (v: number) => {
  const a = Math.abs(v);
  if (a >= 1e6) return (v / 1e6).toFixed(1) + "M";
  if (a >= 1e3) return (v / 1e3).toFixed(a >= 1e4 ? 0 : 1) + "k";
  return String(Math.round(v * 100) / 100);
};
const money = (v: number, unit: string) =>
  unit === "$" ? "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : v.toLocaleString("en-US");

const axis = { fontSize: 13.5, fill: "#5f6368" };
const tooltipStyle = { borderRadius: 8, border: "1px solid #e6e8eb", fontSize: 14, boxShadow: "0 4px 16px rgba(0,0,0,.08)" };

export function LineSeries({ data, xKey, series, unit = "$", height = 260 }: { data: Record<string, unknown>[]; xKey: string; series: Series[]; unit?: string; height?: number }) {
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#eef0f2" vertical={false} />
          <XAxis dataKey={xKey} tick={axis} tickLine={false} axisLine={{ stroke: "#e6e8eb" }} minTickGap={16}
            tickFormatter={(v: string) => (typeof v === "string" && v.length === 10 ? v.slice(5) : v)} />
          <YAxis tick={axis} tickLine={false} axisLine={false} width={48} tickFormatter={compact} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v: number, n) => [money(v, unit), n]} cursor={{ stroke: "#c4c7cc", strokeWidth: 1 }} />
          {series.length > 1 && <Legend iconType="plainline" wrapperStyle={{ fontSize: 14 }} />}
          {series.map((s) => (
            <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2}
              strokeDasharray={s.dashed ? "5 4" : undefined} dot={data.length <= 14 ? { r: 3, strokeWidth: 2, fill: "#fff" } : false}
              activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BarSeries({ data, xKey, series, unit = "$", height = 260, horizontal = false }: {
  data: Record<string, unknown>[]; xKey: string; series: Series[]; unit?: string; height?: number; horizontal?: boolean;
}) {
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <BarChart data={data} layout={horizontal ? "vertical" : "horizontal"} margin={{ top: 8, right: 12, left: 0, bottom: 0 }} barGap={2} barCategoryGap="25%">
          <CartesianGrid stroke="#eef0f2" vertical={horizontal} horizontal={!horizontal} />
          {horizontal
            ? [
                <XAxis key="x" type="number" tick={axis} tickLine={false} axisLine={false} tickFormatter={compact} />,
                <YAxis key="y" type="category" dataKey={xKey} tick={axis} tickLine={false} axisLine={false} width={110} />,
              ]
            : [
                <XAxis key="x" dataKey={xKey} tick={axis} tickLine={false} axisLine={{ stroke: "#e6e8eb" }} minTickGap={8}
                  tickFormatter={(v: string) => (typeof v === "string" && v.length === 10 ? v.slice(5) : v)} />,
                <YAxis key="y" tick={axis} tickLine={false} axisLine={false} width={48} tickFormatter={compact} />,
              ]}
          <Tooltip contentStyle={tooltipStyle} formatter={(v: number, n) => [money(v, unit), n]} cursor={{ fill: "rgba(37,125,224,.06)" }} />
          {series.length > 1 && <Legend iconType="square" wrapperStyle={{ fontSize: 14 }} />}
          {series.map((s) => {
            const last = !s.stack || series.filter((x) => x.stack === s.stack).pop() === s;
            const r = horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0];
            return (
              <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} stackId={s.stack}
                radius={last ? (r as [number, number, number, number]) : undefined}
                stroke={s.stack ? "#fff" : undefined} strokeWidth={s.stack ? 1 : 0} maxBarSize={36} />
            );
          })}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
