"use client";
import { useActionState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { loginAction, setupAdminAction } from "./actions";
import { useT } from "@/components/I18nProvider";
import { LangToggle } from "@/components/LangToggle";
import { APP_VERSION } from "@/lib/version";

export function LoginForm() {
  const { t } = useT();
  const [state, action, pending] = useActionState(loginAction, null);
  return (
    <form action={action} className="card w-full max-w-sm p-6 shadow-xl">
      <div className="flex items-start justify-between">
        <div className="grid size-12 place-items-center rounded-xl bg-brand-700 text-white">
          <ArrowLeftRight size={24} />
        </div>
        <LangToggle />
      </div>
      <h1 className="mt-4 text-xl font-bold">{t.appName}</h1>
      <p className="text-sm text-ink-2">{t.login} · v{APP_VERSION}</p>
      <div className="mt-5 space-y-3">
        <div>
          <label className="label">{t.username}</label>
          <input name="username" className="input" autoComplete="username" required autoFocus />
        </div>
        <div>
          <label className="label">{t.password}</label>
          <input name="password" type="password" className="input" autoComplete="current-password" required />
        </div>
        {state?.error && <p className="text-sm text-red-600">{t.loginFailed}</p>}
        <button className="btn-primary w-full py-2.5" disabled={pending}>
          {pending ? "..." : t.login}
        </button>
      </div>
    </form>
  );
}

export function SetupForm() {
  const { t } = useT();
  const [state, action, pending] = useActionState(setupAdminAction, null);
  return (
    <form action={action} className="card w-full max-w-sm p-6 shadow-xl">
      <div className="flex items-start justify-between">
        <div className="grid size-12 place-items-center rounded-xl bg-brand-700 text-white">
          <ArrowLeftRight size={24} />
        </div>
        <LangToggle />
      </div>
      <h1 className="mt-4 text-xl font-bold">{t.setupTitle}</h1>
      <p className="text-sm text-ink-2">{t.setupHint}</p>
      <div className="mt-5 space-y-3">
        <div>
          <label className="label">{t.username}</label>
          <input name="username" className="input" defaultValue="admin" required />
        </div>
        <div>
          <label className="label">{t.fullName}</label>
          <input name="full_name" className="input" />
        </div>
        <div>
          <label className="label">{t.password} (≥ 6)</label>
          <input name="password" type="password" minLength={6} className="input" autoComplete="new-password" required />
        </div>
        {state?.error && <p className="text-sm text-red-600">{t.required}</p>}
        <button className="btn-primary w-full py-2.5" disabled={pending}>
          {pending ? "..." : t.createAdmin}
        </button>
      </div>
    </form>
  );
}
