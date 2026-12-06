import type { Dict } from "@/lib/i18n";
import { fmtMoney, fmtRate, fmtNum } from "@/lib/format";

export type ReceiptData = {
  txNo?: string; refCode: string; type: string; date: string; time: string; status?: string;
  agentName: string; agentCode: string; agentPhone?: string; cpName?: string; cpPhone?: string;
  fromCurrency: string; amount: number; feeMode: string; percent: number; fee: number; net: number; rate: number;
  totalIn: number; toCurrency: string; toAmount: number; note?: string; createdBy?: string; createdAt?: string;
};
export type Company = { name?: string; nameEn?: string; phone?: string; address?: string };

/** បង្កាន់ដៃ — ប្រើទាំងមើលជាមុន (មុនរក្សាទុក) និងទំព័រលម្អិត */
export function Receipt({ d, c, t, preview }: { d: ReceiptData; c: Company; t: Dict; preview?: boolean }) {
  const typeLabel = d.type === "exchange" ? t.typeExchange : d.type === "send" ? t.typeSend : t.typeReceive;
  const R = ({ k, v, cls = "", mono }: { k: string; v: string; cls?: string; mono?: boolean }) => (
    <div className="flex justify-between gap-3 py-0.5">
      <dt className="text-ink-2">{k}</dt>
      <dd className={`num text-right ${mono ? "font-mono text-sm" : ""} ${cls}`}>{v}</dd>
    </div>
  );
  return (
    <div className="bg-white p-5 text-ink" style={{ width: "100%", maxWidth: 520 }}>
      <div className="border-b-2 border-dashed border-field pb-3 text-center">
        <div className="text-lg font-bold">{c.name}</div>
        {c.nameEn && <div className="text-sm text-ink-2">{c.nameEn}</div>}
        {(c.phone || c.address) && <div className="text-xs text-ink-2">{[c.address, c.phone].filter(Boolean).join(" · ")}</div>}
        <div className="mt-2 inline-block rounded-full border border-field px-3 py-0.5 text-sm font-semibold">{t.receipt} · {typeLabel}</div>
        {preview && <div className="mt-1 text-xs font-semibold text-amber-700">{t.notSavedYet}</div>}
      </div>
      <dl className="border-b-2 border-dashed border-field py-3 text-[0.95rem]">
        {d.txNo && <R k={t.txNo} v={d.txNo} mono />}
        <R k={t.refCode} v={d.refCode || "—"} mono />
        <R k={t.date} v={`${d.date} ${d.time}`} />
        <R k={t.agent} v={`${d.agentName}${d.agentCode ? ` (${d.agentCode})` : ""}`} />
        {d.agentPhone && <R k={t.phone} v={d.agentPhone} />}
        {(d.cpName || d.cpPhone) && <R k={t.counterparty} v={[d.cpName, d.cpPhone].filter(Boolean).join(" · ")} />}
      </dl>
      <dl className="py-3 text-[0.95rem]">
        <R k={t.amount} v={fmtMoney(d.amount, d.fromCurrency)} />
        <R k={`${t.commission} (${fmtNum(d.percent, 2)}%)`} v={(d.feeMode === "add" ? "+ " : "− ") + fmtMoney(d.fee, d.fromCurrency)} />
        <R k={t.netAmount} v={fmtMoney(d.net, d.fromCurrency)} />
        <R k={t.rate} v={`1 ${d.fromCurrency} = ${fmtRate(d.rate)} ${d.toCurrency}`} />
        <div className="my-2 border-t border-field" />
        <R k={t.totalReceive} v={fmtMoney(d.totalIn, d.fromCurrency)} cls="text-in font-bold" />
        <R k={t.receiverGets} v={fmtMoney(d.toAmount, d.toCurrency)} cls="text-out font-bold text-lg" />
      </dl>
      {d.note && <p className="border-t border-dashed border-field pt-2 text-sm text-ink-2">{t.note}: {d.note}</p>}
      <div className="mt-3 flex justify-between text-xs text-ink-2">
        <span>{d.createdBy ? `${t.createdBy}: ${d.createdBy}` : ""}</span>
        <span>{d.createdAt ?? ""}</span>
      </div>
    </div>
  );
}
