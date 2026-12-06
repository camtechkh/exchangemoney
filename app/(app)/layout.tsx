import { requireUser } from "@/lib/auth";
import { getLang } from "@/lib/i18n-server";
import { getSettings } from "@/lib/data";
import { ensureDb } from "@/lib/bootstrap";
import { I18nProvider } from "@/components/I18nProvider";
import { Shell } from "@/components/Shell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  await ensureDb();
  const [lang, settings] = await Promise.all([getLang(), getSettings()]);
  const company = (lang === "en" ? settings.company_name_en : settings.company_name) || settings.company_name || "";
  return (
    <I18nProvider lang={lang}>
      <Shell user={{ name: user.name, role: user.role }} company={company}>
        {children}
      </Shell>
    </I18nProvider>
  );
}
