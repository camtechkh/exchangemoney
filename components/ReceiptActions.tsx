"use client";
import { useState } from "react";
import { FileImage, Printer } from "lucide-react";
import { useT } from "./I18nProvider";

/** បោះពុម្ព / រក្សាទុករូបភាព នៃធាតុ #id (បង្កាន់ដៃ) */
export function ReceiptActions({ targetId, filename }: { targetId: string; filename: string }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  function print() {
    document.body.classList.add("printing-receipt");
    document.body.dataset.printTarget = targetId;
    const done = () => { document.body.classList.remove("printing-receipt"); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 50);
  }
  async function image() {
    const el = document.getElementById(targetId);
    if (!el) return;
    setBusy(true);
    try {
      const { toPng } = await import("html-to-image");
      const url = await toPng(el, { pixelRatio: 2.5, backgroundColor: "#ffffff", cacheBust: true });
      const a = document.createElement("a");
      a.href = url;
      a.download = `${filename}.png`;
      a.click();
    } finally { setBusy(false); }
  }
  return (
    <>
      <button type="button" onClick={print} className="btn-ghost"><Printer size={16} /> {t.print}</button>
      <button type="button" onClick={image} disabled={busy} className="btn-ghost"><FileImage size={16} /> {busy ? t.exporting : t.saveImage}</button>
    </>
  );
}
