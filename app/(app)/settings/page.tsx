import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n-server";
import { getSettings } from "@/lib/data";
import { readAppearance, FONT_SCALES, type FontScale } from "@/lib/theme";
import { PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/forms";
import { saveSettings, changePassword, saveProfile } from "./actions";
import { getMe } from "@/lib/data";
import { AppearanceForm, FontSizeForm } from "./Appearance";
import { SampleDataCard } from "./SampleData";
import { sampleCounts } from "@/lib/sample";
import { APP_VERSION } from "@/lib/version";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string; sample?: string }> }) {
  const me = await requireUser();
  const sp = await searchParams;
  const [{ t }, st, c, sc, prof] = await Promise.all([getT(), getSettings(), cookies(), sampleCounts(), getMe(me.uid)]);
  const fs = (c.get("fs")?.value ?? "m") as FontScale;
  return (
    <>
      <PageHeader title={t.settings} subtitle={`MoneyX v${APP_VERSION}`} />
      {sp.sample && <div className="mb-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{sp.sample === "created" ? t.sampleInserted : t.sampleDeleted}</div>}
      {sp.ok && <div className="mb-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{t.saved}</div>}
      {sp.err && <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{sp.err === "pw" ? t.wrongPassword : t.required}</div>}
      <div className="grid gap-4 lg:grid-cols-2">
        <FontSizeForm current={fs in FONT_SCALES ? fs : "m"} />
        <form action={saveProfile} className="card space-y-3 p-4">
          <div>
            <h2 className="text-lg font-semibold">{t.myProfile} — {me.username}</h2>
            <p className="text-sm text-ink-2">{t.myProfileHint}</p>
          </div>
          <div><label className="label">{t.fullName}</label><input name="full_name" defaultValue={prof.name} className="input" /></div>
          <div><label className="label">{t.phone}</label><input name="phone" defaultValue={prof.phone} className="input" inputMode="tel" /></div>
          <SubmitButton />
        </form>
        {me.role === "admin" && <SampleDataCard agents={sc.a} transactions={sc.t} />}
        {me.role === "admin" && <AppearanceForm initial={readAppearance(st)} />}
        {me.role === "admin" && (
          <form action={saveSettings} className="card space-y-3 p-4">
            <h2 className="font-semibold">{t.companyName}</h2>
            <div><label className="label">{t.companyName}</label><input name="company_name" defaultValue={st.company_name} className="input" /></div>
            <div><label className="label">{t.companyNameEn}</label><input name="company_name_en" defaultValue={st.company_name_en} className="input" /></div>
            <div><label className="label">{t.companyPhone}</label><input name="company_phone" defaultValue={st.company_phone} className="input" /></div>
            <div><label className="label">{t.companyAddress}</label><input name="company_address" defaultValue={st.company_address} className="input" /></div>
            <SubmitButton />
          </form>
        )}
        <form action={changePassword} className="card space-y-3 p-4">
          <h2 className="font-semibold">{t.changePassword} — {me.username}</h2>
          <div><label className="label">{t.currentPassword}</label><input name="current" type="password" className="input" required /></div>
          <div><label className="label">{t.newPassword}</label><input name="password" type="password" minLength={4} className="input" required /></div>
          <SubmitButton />
        </form>
      </div>
    </>
  );
}
