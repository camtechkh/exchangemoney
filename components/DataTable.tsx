"use client";
import { useRef, useState } from "react";
import { FileImage, FileSpreadsheet, FileText } from "lucide-react";
import { useT } from "./I18nProvider";

/* ===== ទាញតារាងចេញជា រូបភាព / Excel / PDF ===== */

type Cell = { text: string; num: number | null; fmt?: string; align: "left" | "right" | "center" };
type Model = { head: string[]; body: Cell[][]; foot: Cell[][] };

const clean = (s: string) => s.replace(/−/g, "-").replace(/\s*\n+\s*/g, " ").replace(/\s+/g, " ").trim();

function parseCell(raw: string): Cell {
  const text = clean(raw);
  const s = text.replace(/^[+]/, "");
  let m: RegExpMatchArray | null;
  if ((m = s.match(/^(-)?\$(-?[\d,]+(?:\.\d+)?)$/))) {
    const n = Number(m[2].replace(/,/g, "")) * (m[1] ? -1 : 1);
    return { text, num: n, fmt: '"$"#,##0.00;-"$"#,##0.00', align: "right" };
  }
  if ((m = s.match(/^([-−]?\s?[\d,]+(?:\.(\d+))?)\s+([A-Z]{3})$/))) {
    const dec = m[2]?.length ?? 0;
    return { text, num: Number(m[1].replace(/[,\s]/g, "")), fmt: `#,##0${dec ? "." + "0".repeat(dec) : ""} "${m[3]}"`, align: "right" };
  }
  if ((m = s.match(/^(-?[\d,]+(?:\.\d+)?)%$/))) {
    return { text, num: Number(m[1].replace(/,/g, "")) / 100, fmt: "0.0%", align: "right" };
  }
  if (/^-?\d{1,3}(,\d{3})*(\.\d+)?$/.test(s) || /^-?\d+(\.\d+)?$/.test(s)) {
    if (/^0\d/.test(s) && !s.includes(".")) return { text, num: null, align: "left" }; // លេខទូរស័ព្ទ
    if (s.replace(/\D/g, "").length > 13) return { text, num: null, align: "left" };   // លេខកូដវែង
    const dec = s.split(".")[1]?.length ?? 0;
    return { text, num: Number(s.replace(/,/g, "")), fmt: dec ? `#,##0.${"0".repeat(Math.min(dec, 8))}` : "#,##0", align: "right" };
  }
  return { text, num: null, align: "left" };
}

/** អត្ថបទក្នុងក្រឡា — ដំណើរការទាំងពេលតារាងលាក់ (ទូរស័ព្ទ) */
function textOf(el: Element): string {
  if ((el as HTMLElement).getClientRects?.().length) return (el as HTMLElement).innerText;
  const parts: string[] = [];
  el.childNodes.forEach((n) => {
    if (n.nodeType === 3) parts.push(n.textContent || "");
    else if (n.nodeType === 1) parts.push(textOf(n as Element));
  });
  return parts.join(" ");
}

function readTable(table: HTMLTableElement): Model {
  const skip = (el: Element) => el.hasAttribute("data-noexport");
  const headRow = table.tHead?.rows[table.tHead.rows.length - 1];
  const keep: number[] = [];
  const head: string[] = [];
  if (headRow) Array.from(headRow.cells).forEach((c, i) => {
    const h = clean(textOf(c));
    if (skip(c) || !h) return; // រំលងជួរឈរ សកម្មភាព (គ្មានចំណងជើង)
    keep.push(i);
    head.push(h);
  });
  const rows = (sec: HTMLTableSectionElement | null) =>
    sec ? Array.from(sec.rows).filter((r) => !r.classList.contains("hidden"))
      .map((r) => {
        // ពង្រីក colspan ឲ្យក្រឡាត្រូវនឹងជួរឈរ
        const cols: (HTMLTableCellElement | null)[] = [];
        Array.from(r.cells).forEach((c) => { cols.push(c); for (let k = 1; k < c.colSpan; k++) cols.push(null); });
        return keep.map((i) => {
        const c = cols[i];
        if (!c) return parseCell("");
        const input = c.querySelector("input:not([type=hidden]):not([type=checkbox]), select") as HTMLInputElement | HTMLSelectElement | null;
        const cb = c.querySelector("input[type=checkbox]") as HTMLInputElement | null;
        const txt = input ? (input instanceof HTMLSelectElement ? input.selectedOptions[0]?.text ?? "" : input.value) : cb ? (cb.checked ? "✓" : "") : textOf(c);
        return parseCell(txt);
      }); }) : [];
  const body: Cell[][] = [];
  for (const tb of Array.from(table.tBodies)) body.push(...rows(tb));
  return { head, body, foot: rows(table.tFoot) };
}

function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

const safeName = (s: string) => s.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, "_").slice(0, 80) || "table";

/* ---------- HTML ស្អាតសម្រាប់ រូបភាព / PDF ---------- */
const CSS = `
.xp{background:#fff;color:#191919;font-family:"Kantumruy Pro","Khmer OS Battambang",system-ui,sans-serif;padding:28px 28px 20px;width:max-content;min-width:640px}
.xp .co{font-size:13px;color:#5f6368}
.xp h2{font-size:20px;font-weight:700;margin:2px 0 2px}
.xp .sub{font-size:13px;color:#5f6368;margin-bottom:14px}
.xp table{border-collapse:collapse;font-size:14px;line-height:1.55}
.xp th{background:#f1f3f5;font-weight:700;text-align:left;padding:8px 12px;border:1px solid #cfd4da;white-space:nowrap}
.xp td{padding:7px 12px;border:1px solid #dfe3e8;white-space:nowrap}
.xp tbody tr:nth-child(even) td{background:#fafbfc}
.xp tfoot td{font-weight:700;background:#eef1f4}
.xp .r{text-align:right;font-variant-numeric:tabular-nums}
.xp .ft{font-size:11px;color:#8a8f94;margin-top:10px}`;

function esc(s: string) {
  return s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]!));
}

function buildNode(m: Model, rows: Cell[][], opts: { title: string; subtitle?: string; company?: string; first: boolean; foot: boolean; footer: string; widths?: number[] }) {
  const wrap = document.createElement("div");
  wrap.style.cssText = "position:fixed;left:-100000px;top:0;z-index:-1";
  const colgroup = opts.widths ? `<colgroup>${opts.widths.map((w) => `<col style="width:${w}px">`).join("")}</colgroup>` : "";
  const tr = (r: Cell[]) => `<tr>${r.map((c) => `<td class="${c.align === "right" ? "r" : ""}">${esc(c.text)}</td>`).join("")}</tr>`;
  wrap.innerHTML = `<style>${CSS}</style><div class="xp">
    ${opts.first ? `${opts.company ? `<div class="co">${esc(opts.company)}</div>` : ""}<h2>${esc(opts.title)}</h2><div class="sub">${esc(opts.subtitle || "")}</div>` : ""}
    <table style="${opts.widths ? "table-layout:fixed" : ""}">${colgroup}<thead><tr>${m.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(tr).join("")}</tbody>${opts.foot && m.foot.length ? `<tfoot>${m.foot.map(tr).join("")}</tfoot>` : ""}</table>
    <div class="ft">${esc(opts.footer)}</div></div>`;
  document.body.appendChild(wrap);
  return wrap;
}

export function DataTable({
  title, subtitle, filename, children, className = "", tools = true,
}: { title: string; subtitle?: string; filename?: string; children: React.ReactNode; className?: string; tools?: boolean }) {
  const { t } = useT();
  const box = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const company = typeof document !== "undefined" ? document.querySelector<HTMLElement>("[data-company]")?.dataset.company : "";
  const stamp = () => new Date().toLocaleString("en-GB", { timeZone: "Asia/Phnom_Penh" });
  const fname = safeName(filename || title);

  function model() {
    const table = box.current?.querySelector("table");
    if (!table) throw new Error("no table");
    return readTable(table);
  }

  async function toImage() {
    setBusy("img");
    try {
      const m = model();
      const { toPng } = await import("html-to-image");
      const node = buildNode(m, m.body, { title, subtitle, company, first: true, foot: true, footer: `${t.generatedAt}: ${stamp()} · MoneyX` });
      const el = node.querySelector(".xp") as HTMLElement;
      const ratio = Math.max(1, Math.min(2, 15000 / Math.max(el.scrollHeight, 1)));
      const url = await toPng(el, { pixelRatio: ratio, backgroundColor: "#ffffff", cacheBust: true });
      node.remove();
      const blob = await (await fetch(url)).blob();
      download(blob, `${fname}.png`);
    } finally { setBusy(null); }
  }

  async function toExcel() {
    setBusy("xls");
    try {
      const m = model();
      const ExcelJS = (await import("exceljs")).default;
      const wb = new ExcelJS.Workbook();
      wb.creator = "MoneyX";
      const ws = wb.addWorksheet(safeName(title).slice(0, 31).replace(/[[\]*?:/\\]/g, ""), { views: [{ state: "frozen", ySplit: 4 }] });
      const n = Math.max(m.head.length, 1);
      ws.mergeCells(1, 1, 1, n); ws.getCell(1, 1).value = (company ? company + " — " : "") + title;
      ws.getCell(1, 1).font = { bold: true, size: 15 };
      ws.mergeCells(2, 1, 2, n); ws.getCell(2, 1).value = `${subtitle ? subtitle + " · " : ""}${t.generatedAt}: ${stamp()}`;
      ws.getCell(2, 1).font = { size: 10, color: { argb: "FF5F6368" } };
      const border = { top: { style: "thin" as const, color: { argb: "FFCFD4DA" } }, left: { style: "thin" as const, color: { argb: "FFCFD4DA" } }, bottom: { style: "thin" as const, color: { argb: "FFCFD4DA" } }, right: { style: "thin" as const, color: { argb: "FFCFD4DA" } } };
      const hr = ws.getRow(4);
      m.head.forEach((h, i) => {
        const c = hr.getCell(i + 1);
        c.value = h; c.font = { bold: true, color: { argb: "FFFFFFFF" } };
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F4E79" } };
        c.alignment = { vertical: "middle", horizontal: "center", wrapText: true }; c.border = border;
      });
      hr.height = 24;
      const widths = m.head.map((h) => Math.max(8, h.length * 1.3));
      const put = (rows: Cell[][], bold: boolean) => rows.forEach((r) => {
        const row = ws.addRow(r.map((c) => (c.num !== null ? c.num : c.text)));
        r.forEach((c, i) => {
          const cell = row.getCell(i + 1);
          if (c.fmt && c.num !== null) cell.numFmt = c.fmt;
          cell.border = border;
          cell.alignment = { horizontal: c.align === "right" ? "right" : "left", vertical: "middle" };
          if (bold) { cell.font = { bold: true }; cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF1F4" } }; }
          widths[i] = Math.max(widths[i] ?? 8, Math.min(60, c.text.length * 1.15 + 2));
        });
      });
      put(m.body, false);
      put(m.foot, true);
      widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
      ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: n } };
      const buf = await wb.xlsx.writeBuffer();
      download(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${fname}.xlsx`);
    } finally { setBusy(null); }
  }

  async function toPdf() {
    setBusy("pdf");
    try {
      const m = model();
      const [{ toCanvas }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
      // វាស់ទំហំជួរឈរពីតារាងពេញ
      const probe = buildNode(m, m.body.slice(0, 300), { title, subtitle, company, first: true, foot: true, footer: "" });
      const ths = Array.from(probe.querySelectorAll("th")) as HTMLElement[];
      const widths = ths.map((th) => Math.ceil(th.getBoundingClientRect().width));
      const tableW = widths.reduce((a, b) => a + b, 0) + 56;
      const landscape = tableW > 820;
      const pdf = new jsPDF({ orientation: landscape ? "landscape" : "portrait", unit: "pt", format: "a4" });
      const pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight(), margin = 24;
      const scale = Math.min(1, (pw - margin * 2) / tableW);
      const usableH = (ph - margin * 2 - 14) / scale; // px ក្នុង layout
      const rowH = (probe.querySelector("tbody tr") as HTMLElement | null)?.getBoundingClientRect().height || 34;
      const headH = (probe.querySelector("thead") as HTMLElement).getBoundingClientRect().height;
      const titleH = (probe.querySelector(".xp") as HTMLElement).getBoundingClientRect().height - (probe.querySelector("table") as HTMLElement).getBoundingClientRect().height;
      probe.remove();
      const per1 = Math.max(5, Math.floor((usableH - titleH - headH) / rowH) - 1);
      const perN = Math.max(5, Math.floor((usableH - headH - 60) / rowH) - 1);
      const pages: Cell[][][] = [];
      let i = 0;
      pages.push(m.body.slice(0, per1)); i = per1;
      while (i < m.body.length) { pages.push(m.body.slice(i, i + perN)); i += perN; }
      const total = pages.length;
      for (let p = 0; p < total; p++) {
        const node = buildNode(m, pages[p], {
          title, subtitle, company, first: p === 0, foot: p === total - 1, widths,
          footer: `${title} · ${t.page} ${p + 1}/${total} · ${t.generatedAt}: ${stamp()}`,
        });
        const el = node.querySelector(".xp") as HTMLElement;
        el.style.width = `${tableW}px`;
        const canvas = await toCanvas(el, { pixelRatio: 2, backgroundColor: "#ffffff" });
        node.remove();
        if (p > 0) pdf.addPage();
        const w = canvas.width / 2 * scale, h = canvas.height / 2 * scale;
        pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", margin, margin, w, Math.min(h, ph - margin * 2));
      }
      pdf.save(`${fname}.pdf`);
    } finally { setBusy(null); }
  }

  return (
    <div className={className}>
      {tools && (
        <div className="no-print flex flex-wrap items-center justify-end gap-1.5 px-3 pt-2">
          <button type="button" onClick={toImage} disabled={!!busy} className="btn-ghost btn-sm"><FileImage size={14} /> {busy === "img" ? t.exporting : t.exportImage}</button>
          <button type="button" onClick={toExcel} disabled={!!busy} className="btn-ghost btn-sm"><FileSpreadsheet size={14} className="text-emerald-700" /> {busy === "xls" ? t.exporting : t.exportExcel}</button>
          <button type="button" onClick={toPdf} disabled={!!busy} className="btn-ghost btn-sm"><FileText size={14} className="text-red-600" /> {busy === "pdf" ? t.exporting : t.exportPdf}</button>
        </div>
      )}
      <div ref={box}>{children}</div>
    </div>
  );
}
