"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { q, q1, tx } from "@/lib/db";
import { requireUser, requireAdmin } from "@/lib/auth";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function saveAgent(_: unknown, fd: FormData): Promise<{ error?: string } | undefined> {
  await requireUser();
  const id = Number(fd.get("id") || 0);
  const kind = s(fd, "kind") === "customer" ? "customer" : "agent";
  const scope = s(fd, "scope") === "international" ? "international" : "local";
  const gender = ["M", "F", "O"].includes(s(fd, "gender")) ? s(fd, "gender") : "";
  const data = {
    full_name: s(fd, "full_name"),
    phone: s(fd, "phone"), phone2: s(fd, "phone2"), email: s(fd, "email"),
    id_type: s(fd, "id_type"), id_number: s(fd, "id_number"),
    address: s(fd, "address"), city: s(fd, "city"),
    country_code: s(fd, "country_code") || null,
    bank_name: s(fd, "bank_name"), bank_account: s(fd, "bank_account"),
    note: s(fd, "note"),
    active: fd.get("active") === "on" || !fd.has("active_present"),
  };
  if (!data.full_name) return { error: "full_name" };
  let code = s(fd, "code").toUpperCase();

  try {
    const newId = await tx(async (c) => {
      if (!code) {
        const prefix = kind === "customer" ? "CU" : "AG";
        const r = await c.query(
          `INSERT INTO counters(key, value) VALUES ($1, 1)
           ON CONFLICT (key) DO UPDATE SET value = counters.value + 1 RETURNING value`,
          ["agent_" + prefix]
        );
        // រំលងកូដដែលមានរួច
        let n = Number(r.rows[0].value);
        for (;;) {
          code = `${prefix}${String(n).padStart(5, "0")}`;
          const ex = await c.query("SELECT 1 FROM agents WHERE code = $1", [code]);
          if (!ex.rowCount) break;
          n++;
        }
        await c.query("UPDATE counters SET value = $2 WHERE key = $1", ["agent_" + prefix, n]);
      }
      const dup = await c.query("SELECT id FROM agents WHERE code = $1 AND id <> $2", [code, id]);
      if (dup.rowCount) throw new Error("DUP");
      const vals = [code, kind, scope, data.full_name, gender, data.phone, data.phone2, data.email, data.id_type, data.id_number,
        data.address, data.city, data.country_code, data.bank_name, data.bank_account, data.note, data.active];
      if (id) {
        await c.query(
          `UPDATE agents SET code=$1, kind=$2, scope=$3, full_name=$4, gender=$5, phone=$6, phone2=$7, email=$8, id_type=$9,
             id_number=$10, address=$11, city=$12, country_code=$13, bank_name=$14, bank_account=$15, note=$16, active=$17,
             updated_at=now() WHERE id=$18`,
          [...vals, id]
        );
        return id;
      }
      const r = await c.query(
        `INSERT INTO agents (code, kind, scope, full_name, gender, phone, phone2, email, id_type, id_number, address, city,
           country_code, bank_name, bank_account, note, active)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING id`,
        vals
      );
      return Number(r.rows[0].id);
    });
    revalidatePath("/agents");
    redirect(`/agents/${newId}`);
  } catch (e) {
    if (e instanceof Error && e.message === "DUP") return { error: "dup" };
    throw e;
  }
}

export async function deleteAgent(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  const used = await q1<{ n: number }>("SELECT count(*)::int n FROM transactions WHERE agent_id = $1", [id]);
  if (used && used.n > 0) redirect(`/agents/${id}?err=used`);
  await q("DELETE FROM agents WHERE id = $1", [id]);
  revalidatePath("/agents");
  redirect("/agents");
}
