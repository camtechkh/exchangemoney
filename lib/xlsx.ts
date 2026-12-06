import "server-only";
import ExcelJS from "exceljs";

export type Col = { header: string; key: string; width?: number; fmt?: string };
export type Sheet = { name: string; title?: string; subtitle?: string; columns: Col[]; rows: Record<string, unknown>[] };

const border = {
  top: { style: "thin" as const, color: { argb: "FFCFD4DA" } }, left: { style: "thin" as const, color: { argb: "FFCFD4DA" } },
  bottom: { style: "thin" as const, color: { argb: "FFCFD4DA" } }, right: { style: "thin" as const, color: { argb: "FFCFD4DA" } },
};

/** បង្កើតឯកសារ Excel ដែលមានក្បាលតារាងច្បាស់ ពណ៌ ស៊ុម និងទំហំជួរឈរ */
export async function buildXlsx(sheets: Sheet[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "MoneyX";
  wb.created = new Date();
  for (const sh of sheets) {
    const top = sh.title ? 3 : 0;
    const ws = wb.addWorksheet(sh.name.slice(0, 31).replace(/[[\]*?:/\\]/g, ""), { views: [{ state: "frozen", ySplit: top + 1 }] });
    const n = Math.max(1, sh.columns.length);
    if (sh.title) {
      ws.mergeCells(1, 1, 1, n);
      ws.getCell(1, 1).value = sh.title;
      ws.getCell(1, 1).font = { bold: true, size: 15 };
      ws.mergeCells(2, 1, 2, n);
      ws.getCell(2, 1).value = sh.subtitle ?? "";
      ws.getCell(2, 1).font = { size: 10, color: { argb: "FF5F6368" } };
    }
    const hr = ws.getRow(top + 1);
    sh.columns.forEach((c, i) => {
      const cell = hr.getCell(i + 1);
      cell.value = c.header;
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F4E79" } };
      cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
      cell.border = border;
      ws.getColumn(i + 1).width = c.width ?? Math.max(10, c.header.length * 1.4);
    });
    hr.height = 26;
    for (const r of sh.rows) {
      const row = ws.addRow(sh.columns.map((c) => {
        const v = r[c.key];
        return v === null || v === undefined ? "" : v instanceof Date ? v : typeof v === "boolean" ? (v ? "✓" : "") : v;
      }));
      sh.columns.forEach((c, i) => {
        const cell = row.getCell(i + 1);
        cell.border = border;
        if (c.fmt) cell.numFmt = c.fmt;
      });
    }
    if (sh.rows.length) ws.autoFilter = { from: { row: top + 1, column: 1 }, to: { row: top + 1, column: n } };
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export function xlsxResponse(buf: Buffer, filename: string) {
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

export const F = { money: "#,##0.00", usd: '"$"#,##0.00;-"$"#,##0.00', rate: "#,##0.########", int: "#,##0", pct: "0.00" };
