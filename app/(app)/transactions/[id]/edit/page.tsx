import { notFound } from "next/navigation";
import { getT } from "@/lib/i18n-server";
import { q1 } from "@/lib/db";
import { getAgentsLite, getCurrencies, getRules, getMe, getSettings, companyOf } from "@/lib/data";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { TxForm, type TxInitial } from "../../TxForm";

export default async function EditTxPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const [{ t }, agents, currencies, rules, me, st, x] = await Promise.all([
    getT(), getAgentsLite(false), getCurrencies(), getRules(true), getMe(user.uid), getSettings(),
    q1<TxInitial & { tx_no: string; commission_rule_id: number | null; commission_amount: number }>(
      `SELECT id, tx_no, agent_id, ref_code, tx_type, tx_date, to_char(tx_time,'HH24:MI') tx_time, from_currency, from_amount,
              to_currency, rate, fee_mode, commission_rule_id, commission_amount, counterparty_name, counterparty_phone, note, status
         FROM transactions WHERE id = $1`, [Number(id) || 0]),
  ]);
  if (!x) notFound();
  // ប្រតិបត្តិការដែលកម្រៃកែដោយដៃ (គ្មាន rule) រក្សាកម្រៃដដែល
  const initial: TxInitial = { ...x, fee_override: x.commission_rule_id == null ? x.commission_amount : null };
  return (
    <>
      <PageHeader title={`${t.editTx} — ${x.tx_no}`} />
      <TxForm agents={agents} currencies={currencies} rules={rules} initial={initial} me={me} company={companyOf(st)} />
    </>
  );
}
