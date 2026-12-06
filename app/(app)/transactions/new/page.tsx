import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { getT } from "@/lib/i18n-server";
import { q1 } from "@/lib/db";
import { getAgentsLite, getCurrencies, getRules, getMe, getSettings, companyOf } from "@/lib/data";
import { requireUser } from "@/lib/auth";
import { todayStr, nowTimeStr } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import { TxForm } from "../TxForm";
import type { TxType } from "@/lib/commission";

export default async function NewTxPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const [{ t }, agents, currencies, rules, me, st] = await Promise.all([getT(), getAgentsLite(true), getCurrencies(true), getRules(true), getMe(user.uid), getSettings()]);
  const saved = sp.saved ? await q1<{ id: number; tx_no: string }>("SELECT id, tx_no FROM transactions WHERE id = $1", [Number(sp.saved)]) : null;
  const has = (c?: string) => (c && currencies.some((x) => x.code === c) ? c : undefined);
  const type = (["exchange", "send", "receive"].includes(sp.type || "") ? sp.type : "exchange") as TxType;
  return (
    <>
      <PageHeader title={t.newTransaction} />
      {saved && (
        <div className="mb-3 flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          <CheckCircle2 size={18} /> {t.saved}: <Link href={`/transactions/${saved.id}`} className="font-mono font-semibold underline">{saved.tx_no}</Link>
        </div>
      )}
      <TxForm
        key={sp.saved ?? "new"}
        agents={agents}
        currencies={currencies}
        rules={rules}
        me={me}
        company={companyOf(st)}
        initial={{
          agent_id: sp.agent ? Number(sp.agent) : null,
          tx_type: type,
          tx_date: todayStr(),
          tx_time: nowTimeStr(),
          from_currency: has(sp.from) ?? "USD",
          to_currency: has(sp.to) ?? (currencies.find((c) => c.code === "KHR") ? "KHR" : currencies[0]?.code ?? "USD"),
        }}
      />
    </>
  );
}
