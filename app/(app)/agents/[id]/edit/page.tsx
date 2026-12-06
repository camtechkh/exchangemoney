import { notFound } from "next/navigation";
import { q1 } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { getCountries } from "@/lib/data";
import { PageHeader } from "@/components/ui";
import { AgentForm, type AgentRow } from "../../AgentForm";

export default async function EditAgentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ t }, countries, agent] = await Promise.all([
    getT(), getCountries(), q1<AgentRow>("SELECT * FROM agents WHERE id = $1", [Number(id) || 0]),
  ]);
  if (!agent) notFound();
  return (
    <>
      <PageHeader title={`${t.editAgent} — ${agent.full_name}`} />
      <AgentForm agent={agent} countries={countries} />
    </>
  );
}
