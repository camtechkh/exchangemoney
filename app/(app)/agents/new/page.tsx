import { getT } from "@/lib/i18n-server";
import { getCountries } from "@/lib/data";
import { PageHeader } from "@/components/ui";
import { AgentForm } from "../AgentForm";

export default async function NewAgentPage() {
  const [{ t }, countries] = await Promise.all([getT(), getCountries(true)]);
  return (
    <>
      <PageHeader title={t.newAgent} />
      <AgentForm countries={countries} />
    </>
  );
}
