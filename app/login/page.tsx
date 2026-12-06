import { getLang } from "@/lib/i18n-server";
import { dicts } from "@/lib/i18n";
import { hasUsers } from "@/lib/bootstrap";
import { I18nProvider } from "@/components/I18nProvider";
import { LoginForm, SetupForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const lang = await getLang();
  let mode: "login" | "setup" | "error" = "login";
  let detail = "";
  try {
    mode = (await hasUsers()) ? "login" : "setup";
  } catch (e) {
    mode = "error";
    detail = e instanceof Error ? e.message : String(e);
  }
  return (
    <I18nProvider lang={lang}>
      <main className="min-h-dvh grid place-items-center p-4 bg-gradient-to-br from-brand-700 to-brand-500">
        {mode === "login" && <LoginForm />}
        {mode === "setup" && <SetupForm />}
        {mode === "error" && (
          <div className="card max-w-md p-6">
            <h1 className="font-bold text-red-600">{dicts[lang].dbError}</h1>
            <pre className="mt-3 whitespace-pre-wrap break-all rounded bg-surface p-2 text-xs text-ink-2">{detail}</pre>
          </div>
        )}
      </main>
    </I18nProvider>
  );
}
