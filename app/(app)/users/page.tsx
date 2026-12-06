import Link from "next/link";
import { DataTable } from "@/components/DataTable";
import { requireAdmin } from "@/lib/auth";
import { getT } from "@/lib/i18n-server";
import { q } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { SubmitButton, DeleteButton } from "@/components/forms";
import { saveUser, deleteUser } from "./actions";

type U = { id: number; username: string; full_name: string; phone: string; role: string; active: boolean; n: number };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ edit?: string; ok?: string; err?: string }> }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const [{ t }, users] = await Promise.all([
    getT(),
    q<U>("SELECT u.*, (SELECT count(*)::int FROM transactions x WHERE x.created_by = u.id) n FROM users u ORDER BY u.id"),
  ]);
  const e = sp.edit ? users.find((u) => u.id === Number(sp.edit)) : undefined;
  return (
    <>
      <PageHeader title={t.users} />
      {sp.ok && <div className="mb-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{t.saved}</div>}
      {sp.err && <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{sp.err === "dup" ? t.codeExists : t.required}</div>}
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <DataTable title={t.users} className="card overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className="th">{t.username}</th><th className="th">{t.fullName}</th><th className="th">{t.phone}</th><th className="th">{t.role}</th>
              <th className="th">{t.status}</th><th className="th text-right">{t.transactions}</th><th className="th"></th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className={e?.id === u.id ? "bg-brand-50" : ""}>
                  <td className="td font-mono">{u.username}</td>
                  <td className="td">{u.full_name}</td>
                  <td className="td">{u.phone || "—"}</td>
                  <td className="td">{u.role === "admin" ? t.roleAdmin : t.roleStaff}</td>
                  <td className="td">{u.active ? t.active : t.inactive}</td>
                  <td className="td num text-right">{u.n}</td>
                  <td className="td"><div className="flex justify-end gap-1">
                    <Link href={`/users?edit=${u.id}`} className="btn-ghost btn-sm">{t.edit}</Link>
                    {u.id !== me.uid && u.n === 0 && <DeleteButton action={deleteUser} id={u.id} />}
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTable>
        <form action={saveUser} key={e?.id ?? "new"} className="card space-y-3 p-4">
          <h2 className="font-semibold">{e ? `${t.edit}: ${e.username}` : t.newUser}</h2>
          {e && <input type="hidden" name="id" value={e.id} />}
          <div><label className="label">{t.username}</label><input name="username" defaultValue={e?.username} className="input" required /></div>
          <div><label className="label">{t.fullName}</label><input name="full_name" defaultValue={e?.full_name} className="input" /></div>
          <div><label className="label">{t.phone}</label><input name="phone" defaultValue={e?.phone} className="input" inputMode="tel" /></div>
          <div><label className="label">{t.role}</label>
            <select name="role" defaultValue={e?.role ?? "staff"} className="input">
              <option value="staff">{t.roleStaff}</option><option value="admin">{t.roleAdmin}</option>
            </select></div>
          <div><label className="label">{e ? t.newPassword : t.password}</label>
            <input name="password" type="password" className="input" placeholder={e ? t.leaveBlank : ""} required={!e} minLength={4} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={e?.active ?? true} className="size-4" /> {t.active}</label>
          <div className="flex gap-2"><SubmitButton />{e && <Link href="/users" className="btn-ghost">{t.cancel}</Link>}</div>
        </form>
      </div>
    </>
  );
}
