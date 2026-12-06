"use server";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { q, q1, tx } from "@/lib/db";
import { requireAdmin, requireUser } from "@/lib/auth";

export async function saveSettings(fd: FormData) {
  await requireAdmin();
  const keys = ["company_name", "company_name_en", "company_phone", "company_address"];
  await tx(async (c) => {
    for (const k of keys) {
      await c.query(
        "INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
        [k, String(fd.get(k) ?? "").trim()]
      );
    }
  });
  revalidatePath("/", "layout");
  redirect("/settings?ok=1");
}

export async function changePassword(fd: FormData) {
  const me = await requireUser();
  const cur = String(fd.get("current") || "");
  const pw = String(fd.get("password") || "");
  const u = await q1<{ password_hash: string }>("SELECT password_hash FROM users WHERE id=$1", [me.uid]);
  if (!u || !(await bcrypt.compare(cur, u.password_hash))) redirect("/settings?err=pw");
  if (pw.length < 4) redirect("/settings?err=short");
  await q("UPDATE users SET password_hash=$2 WHERE id=$1", [me.uid, await bcrypt.hash(pw, 10)]);
  redirect("/settings?ok=pw");
}

export async function saveAppearance(fd: FormData) {
  await requireAdmin();
  const allowed: Record<string, string[]> = {
    ui_theme: ["blue", "teal", "green", "purple", "red", "orange", "navy", "slate"],
    ui_sidebar: ["brand", "dark", "light"],
    ui_radius: ["square", "normal", "round"],
    ui_button: ["compact", "normal", "large"],
  };
  await tx(async (c) => {
    for (const [k, vals] of Object.entries(allowed)) {
      const v = String(fd.get(k) ?? "");
      if (!vals.includes(v)) continue;
      await c.query("INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [k, v]);
    }
  });
  revalidatePath("/", "layout");
  redirect("/settings?ok=1");
}
