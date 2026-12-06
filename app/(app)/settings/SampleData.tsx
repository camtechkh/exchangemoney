"use client";
import { Database, RotateCcw } from "lucide-react";
import { useT } from "@/components/I18nProvider";
import { SubmitButton } from "@/components/forms";
import { insertSampleAction, resetSampleAction } from "./actions";

export function SampleDataCard({ agents, transactions }: { agents: number; transactions: number }) {
  const { t } = useT();
  return (
    <div className="card space-y-3 p-4">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Database size={20} /> {t.sampleData}</h2>
      <p className="text-sm text-ink-2">{t.sampleDataHint}</p>
      <div className="flex gap-3 rounded-lg bg-surface p-3 text-sm">
        <span>{t.sampleCount}:</span>
        <b>{agents} {t.agentsShort}</b> · <b>{transactions} {t.transactions}</b>
      </div>
      <div className="flex flex-wrap gap-2">
        <form action={insertSampleAction}>
          <SubmitButton className="btn-primary"><Database size={16} /> {t.insertSample}</SubmitButton>
        </form>
        <form action={resetSampleAction} onSubmit={(e) => { if (!confirm(t.confirmReset)) e.preventDefault(); }}>
          <SubmitButton className="btn-danger"><RotateCcw size={16} /> {t.resetSample}</SubmitButton>
        </form>
      </div>
    </div>
  );
}
