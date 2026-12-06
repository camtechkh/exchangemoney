import { getLang } from "@/lib/i18n-server";
import { I18nProvider } from "@/components/I18nProvider";
import { LoginForm } from "./LoginForm";

export default async function LoginPage() {
  const lang = await getLang();
  return (
    <I18nProvider lang={lang}>
      <main className="min-h-dvh grid place-items-center p-4 bg-gradient-to-br from-brand-700 to-brand-500">
        <LoginForm />
      </main>
    </I18nProvider>
  );
}
