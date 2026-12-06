"use client";
import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRightLeft, Eye, RotateCcw, Save, X } from "lucide-react";
import { saveTransaction } from "./actions";
import { useT } from "@/components/I18nProvider";
import { AgentPicker } from "@/components/AgentPicker";
import { SubmitButton } from "@/components/forms";
import { Receipt, type Company } from "@/components/Receipt";
import { ReceiptActions } from "@/components/ReceiptActions";
import { calculate, reverseAmount, type Rule, type TxType, type FeeMode } from "@/lib/commission";
import { fmtMoney, fmtUsd, fmtRate, fmtNum } from "@/lib/format";

type Cur = { code: string; name_kh: string; name_en: string; symbol: string; rate_per_usd: number; decimals: number };
type Ag = { id: number; code: string; full_name: string; phone: string; country_code: string | null; region: string | null };
type CpMode = "me" | "agent" | "other";

export type TxInitial = {
  id?: number; agent_id?: number | null; ref_code?: string; tx_type?: TxType; tx_date: string; tx_time: string;
  from_currency: string; from_amount?: number | null; to_currency: string; rate?: number | null; fee_mode?: FeeMode;
  fee_override?: number | null; counterparty_name?: string; counterparty_phone?: string; note?: string; status?: string;
};

export function TxForm({ agents, currencies, rules, initial, me, company }: {
  agents: Ag[]; currencies: Cur[]; rules: Rule[]; initial: TxInitial;
  me: { name: string; phone: string }; company: Company;
}) {
  const { t, lang } = useT();
  const [state, action] = useActionState(saveTransaction, undefined);

  const [agentId, setAgentId] = useState<number | null>(initial.agent_id ?? null);
  const [ref, setRef] = useState(initial.ref_code ?? "");
  const [type, setType] = useState<TxType>(initial.tx_type ?? "exchange");
  const [date, setDate] = useState(initial.tx_date);
  const [time, setTime] = useState(initial.tx_time);
  const [fromC, setFromC] = useState(initial.from_currency);
  const [toC, setToC] = useState(initial.to_currency);
  const [amountStr, setAmountStr] = useState(initial.from_amount ? String(initial.from_amount) : "");
  const [toStr, setToStr] = useState<string | null>(null);
  const [rateStr, setRateStr] = useState<string>(initial.rate ? String(initial.rate) : "");
  const [feeMode, setFeeMode] = useState<FeeMode>(initial.fee_mode ?? "deduct");
  const [feeOn, setFeeOn] = useState(initial.fee_override != null);
  const [feeStr, setFeeStr] = useState(initial.fee_override != null ? String(initial.fee_override) : "");
  const [status, setStatus] = useState(initial.status ?? "completed");
  const [note, setNote] = useState(initial.note ?? "");
  const [allowDup, setAllowDup] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // អ្នកផ្ញើ/អ្នកទទួល — លំនាំដើម = ខ្ញុំ (អ្នកប្រើប្រព័ន្ធ)
  const isEdit = !!initial.id;
  const [cpMode, setCpMode] = useState<CpMode>(isEdit ? "other" : "me");
  const [cpName, setCpName] = useState(isEdit ? initial.counterparty_name ?? "" : me.name);
  const [cpPhone, setCpPhone] = useState(isEdit ? initial.counterparty_phone ?? "" : me.phone);

  const from = currencies.find((c) => c.code === fromC) || currencies[0];
  const to = currencies.find((c) => c.code === toC) || currencies[0];
  const agent = agents.find((a) => a.id === agentId) || null;
  const num = (s: string) => { const v = Number(s.replace(/,/g, "")); return isFinite(v) ? v : 0; };
  const rate = rateStr ? num(rateStr) : null;
  const feeOverride = feeOn && feeStr !== "" ? num(feeStr) : null;

  const base = { rules, agent, txType: type, from, to, rate, feeMode, feeOverride };
  const amount = useMemo(() => {
    if (toStr !== null) return reverseAmount(base, num(toStr));
    return num(amountStr);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toStr, amountStr, rules, agent, type, from, to, rate, feeMode, feeOverride]);
  const r = calculate({ ...base, amount });

  const amountDisplay = toStr !== null ? (amount ? String(amount) : "") : amountStr;
  const toDisplay = toStr !== null ? toStr : r.toAmount ? String(r.toAmount) : "";
  const curLabel = (c: Cur) => `${c.code} — ${lang === "kh" ? c.name_kh || c.name_en : c.name_en}`;
  const err = (f: string) => state?.field === f;
  const scopeLabel = { agent: t.scopeAgent, country: t.scopeCountry, region: t.scopeRegion, default: t.scopeDefault };

  function swap() { setFromC(toC); setToC(fromC); setRateStr(""); setToStr(null); }
  function pickCp(m: CpMode, ag = agent) {
    setCpMode(m);
    if (m === "me") { setCpName(me.name); setCpPhone(me.phone); }
    else if (m === "agent") { setCpName(ag?.full_name ?? ""); setCpPhone(ag?.phone ?? ""); }
    else { setCpName(""); setCpPhone(""); }
  }
  function onAgent(id: number | null) {
    setAgentId(id);
    if (cpMode === "agent") pickCp("agent", agents.find((a) => a.id === id) || null);
  }

  const receiptData = {
    refCode: ref, type, date, time, agentName: agent?.full_name ?? "—", agentCode: agent?.code ?? "", agentPhone: agent?.phone,
    cpName, cpPhone, fromCurrency: fromC, amount, feeMode, percent: r.percent, fee: r.fee, net: r.net, rate: r.rate,
    totalIn: r.totalIn, toCurrency: toC, toAmount: r.toAmount, note, createdBy: me.name,
  };

  return (
    <form action={action} className="grid gap-4 lg:grid-cols-[1fr_360px]">
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="agent_id" value={agentId ?? ""} />
      <input type="hidden" name="tx_type" value={type} />
      <input type="hidden" name="from_amount" value={amount || ""} />
      <input type="hidden" name="fee_mode" value={feeMode} />

      <div className="card space-y-6 p-4 pt-5 lg:p-5 lg:pt-6">
        {/* Tab ប្រភេទ */}
        <div className="seg grid-cols-3">
          {([["exchange", t.typeExchange], ["send", t.typeSend], ["receive", t.typeReceive]] as const).map(([v, l]) => (
            <button key={v} type="button" onClick={() => setType(v)} className={`seg-btn ${type === v ? "seg-on" : ""}`}>{l}</button>
          ))}
        </div>

        <fieldset className="fieldset">
          <legend className="legend-title">{t.secTx}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label">{t.agent} <span className="text-red-500">*</span></label>
              <AgentPicker agents={agents} value={agentId} onChange={onAgent} placeholder={t.selectAgent} invalid={err("agent_id")} />
              {err("agent_id") && <p className="mt-1 text-xs text-red-600">{t.required}</p>}
            </div>
            <div className="sm:col-span-2">
              <label className="label">{t.refCode} <span className="text-red-500">*</span></label>
              <input name="ref_code" value={ref} onChange={(e) => setRef(e.target.value)} className={`input font-mono placeholder:font-sans ${err("ref_code") ? "!border-red-400" : ""}`} placeholder={t.refCodeHint} required />
              {state?.error === "dup" && (
                <label className="mt-1 flex items-center gap-2 text-xs text-amber-700">
                  <input type="checkbox" name="allow_dup" checked={allowDup} onChange={(e) => setAllowDup(e.target.checked)} /> {t.refExists} — OK?
                </label>
              )}
            </div>
            <div>
              <label className="label">{t.date}</label>
              <input type="date" name="tx_date" value={date} onChange={(e) => setDate(e.target.value)} className="input" required />
            </div>
            <div>
              <label className="label">{t.time}</label>
              <input type="time" name="tx_time" value={time} onChange={(e) => setTime(e.target.value)} className="input" required />
            </div>
          </div>
        </fieldset>

        <fieldset className="fieldset">
          <legend className="legend-title">{t.secAmount}</legend>
          <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
            <div className="space-y-2 rounded-[var(--ui-radius)] border border-field bg-surface/60 p-2.5">
              <label className="label">{t.amount} <span className="text-red-500">*</span></label>
              <select name="from_currency" value={fromC} onChange={(e) => { setFromC(e.target.value); setRateStr(""); }} className="input">
                {currencies.map((c) => <option key={c.code} value={c.code}>{curLabel(c)}</option>)}
              </select>
              <input inputMode="decimal" value={amountDisplay} onChange={(e) => { setAmountStr(e.target.value); setToStr(null); }}
                className={`input num !text-xl font-semibold ${err("from_amount") ? "!border-red-400" : ""}`} placeholder="0" />
            </div>
            <button type="button" onClick={swap} className="btn-ghost mx-auto mb-6 rounded-full p-2.5" title="swap"><ArrowRightLeft size={18} /></button>
            <div className="space-y-2 rounded-[var(--ui-radius)] border border-field bg-surface/60 p-2.5">
              <label className="label">{t.toAmount}</label>
              <select name="to_currency" value={toC} onChange={(e) => { setToC(e.target.value); setRateStr(""); }} className="input">
                {currencies.map((c) => <option key={c.code} value={c.code}>{curLabel(c)}</option>)}
              </select>
              <input inputMode="decimal" value={toDisplay} onChange={(e) => setToStr(e.target.value)}
                className="input num !text-xl font-semibold text-out" placeholder="0" title={t.enterToAmount} />
            </div>
          </div>
          <div className="mt-4 grid gap-3 border-t border-dashed border-field pt-4 sm:grid-cols-2">
            <div>
              <label className="label">{t.rate} (1 {fromC} = ? {toC})</label>
              <div className="flex gap-2">
                <input name="rate" inputMode="decimal" value={rateStr} onChange={(e) => setRateStr(e.target.value)} className="input num" placeholder={fmtRate(r.marketRate)} />
                {rateStr && <button type="button" onClick={() => setRateStr("")} className="btn-ghost px-2" title={t.marketRate}><RotateCcw size={14} /></button>}
              </div>
              <p className="mt-1 text-xs text-ink-2">{t.marketRate}: {fmtRate(r.marketRate)}</p>
            </div>
            <div>
              <label className="label">{t.feeMode}</label>
              <select value={feeMode} onChange={(e) => setFeeMode(e.target.value as FeeMode)} className="input">
                <option value="deduct">{t.feeDeduct}</option>
                <option value="add">{t.feeAdd}</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="fee_override_on" checked={feeOn} onChange={(e) => { setFeeOn(e.target.checked); if (e.target.checked && !feeStr) setFeeStr(String(r.fee)); }} className="size-4" />
                {t.overrideFee}
              </label>
              {feeOn && (
                <div className="mt-2 flex items-center gap-2">
                  <input name="fee_override" inputMode="decimal" value={feeStr} onChange={(e) => setFeeStr(e.target.value)} className="input num max-w-48" />
                  <span className="text-sm text-ink-2">{fromC}</span>
                </div>
              )}
            </div>
          </div>
        </fieldset>

        <fieldset className="fieldset">
          <legend className="legend-title">{t.secParty}</legend>
          <div className="label">{t.cpWho}</div>
          <div className="seg mb-3 grid-cols-1 sm:grid-cols-3">
            {([["me", `${t.cpMe}${me.name ? ` — ${me.name}` : ""}`], ["agent", t.cpAgent], ["other", t.cpOther]] as [CpMode, string][]).map(([m, l]) => (
              <button key={m} type="button" onClick={() => pickCp(m)} className={`seg-btn px-2 text-sm ${cpMode === m ? "seg-on" : ""}`}>{l}</button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">{t.counterparty}</label>
              <input name="counterparty_name" value={cpName} onChange={(e) => setCpName(e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">{t.counterpartyPhone}</label>
              <input name="counterparty_phone" value={cpPhone} onChange={(e) => setCpPhone(e.target.value)} className="input" inputMode="tel" />
            </div>
          </div>
        </fieldset>

        <fieldset className="fieldset">
          <legend className="legend-title">{t.secOther}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">{t.status}</label>
              <select name="status" value={status} onChange={(e) => setStatus(e.target.value)} className="input">
                <option value="completed">{t.statusCompleted}</option>
                <option value="pending">{t.statusPending}</option>
                <option value="cancelled">{t.statusCancelled}</option>
              </select>
            </div>
            <div>
              <label className="label">{t.note}</label>
              <input name="note" value={note} onChange={(e) => setNote(e.target.value)} className="input" />
            </div>
          </div>
        </fieldset>
      </div>

      {/* សេចក្ដីសង្ខេប */}
      <div className="lg:sticky lg:top-16 lg:self-start">
        <div className="card overflow-hidden">
          <div className="bg-brand-700 p-4 text-white">
            <div className="text-sm text-white/75">{t.calcSummary}</div>
            <div className="num mt-1 text-2xl font-bold">{fmtMoney(r.toAmount, toC, to.decimals)}</div>
            <div className="text-sm text-white/75">{t.receiverGets}</div>
          </div>
          <dl className="space-y-2 p-4 text-[0.95rem]">
            <Row k={t.amount} v={fmtMoney(amount, fromC, from.decimals)} />
            <Row k={`${t.commission} (${fmtNum(r.percent, 2)}%)`} v={(feeMode === "deduct" ? "− " : "+ ") + fmtMoney(r.fee, fromC, from.decimals)} />
            <Row k={t.netAmount} v={fmtMoney(r.net, fromC, from.decimals)} />
            <Row k={t.rate} v={`× ${fmtRate(r.rate)}`} />
            <div className="border-t border-field pt-2" />
            <Row k={t.totalReceive} v={fmtMoney(r.totalIn, fromC, from.decimals)} cls="text-in font-semibold" />
            <Row k={t.receiverGets} v={fmtMoney(r.toAmount, toC, to.decimals)} cls="text-out font-semibold" />
            <div className="border-t border-field pt-2" />
            <Row k={t.commission} v={fmtUsd(r.feeUsd)} />
            <Row k={t.fxProfit} v={fmtUsd(r.fxProfitUsd)} />
            <Row k={t.profit} v={fmtUsd(r.profitUsd)} cls="text-brand-600 font-bold" />
            <div className="rounded-lg border border-line bg-surface p-2 text-xs text-ink-2">
              {t.ruleUsed}: {feeOverride != null ? t.overrideFee : r.rule ? `${scopeLabel[r.rule.scope]} · ${r.rule.name || "#" + r.rule.id} (${fmtNum(r.rule.percent, 2)}%${r.rule.fixed_usd ? " + $" + fmtNum(r.rule.fixed_usd) : ""})` : t.noRule}
            </div>
          </dl>
          {state?.error && state.error !== "dup" && <p className="px-4 pb-2 text-sm text-red-600">{t.required}: {state.field}</p>}
          <div className="grid gap-2 border-t border-line p-4">
            <button type="button" onClick={() => setShowPreview(true)} className="btn-ghost w-full"><Eye size={16} /> {t.previewReceipt} · {t.print} / {t.saveImage}</button>
            <div className="grid grid-cols-2 gap-2">
              <SubmitButton className="btn-primary"><Save size={16} /> {t.save}</SubmitButton>
              {!initial.id ? <SubmitButton className="btn-ghost" name="intent" value="new">{t.saveAndNew}</SubmitButton>
                : <Link href={`/transactions/${initial.id}`} className="btn-ghost">{t.cancel}</Link>}
            </div>
            {!initial.id && <Link href="/transactions" className="btn-ghost w-full">{t.cancel}</Link>}
          </div>
        </div>
        <p className="mt-2 px-1 text-xs text-ink-2">{t.enterToAmount}</p>
      </div>

      {showPreview && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-3 sm:items-center" onClick={() => setShowPreview(false)}>
          <div className="w-full max-w-[560px] rounded-[var(--card-radius)] bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-line p-3">
              <div className="font-semibold">{t.previewReceipt}</div>
              <div className="flex flex-wrap gap-2">
                <ReceiptActions targetId="receipt-preview" filename={`receipt_${ref || "preview"}`} />
                <button type="button" onClick={() => setShowPreview(false)} className="btn-ghost px-2" title={t.close}><X size={18} /></button>
              </div>
            </div>
            <div id="receipt-preview" className="receipt-print flex justify-center bg-white">
              <Receipt d={receiptData} c={company} t={t} preview />
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

function Row({ k, v, cls = "" }: { k: string; v: string; cls?: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-2">{k}</dt>
      <dd className={`num text-right ${cls}`}>{v}</dd>
    </div>
  );
}
