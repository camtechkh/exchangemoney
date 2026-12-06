"use server";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { q, q1, tx } from "@/lib/db";
import { requireAdmin, requireUser } from "@/lib/auth";
import { APPEARANCE_KEYS, DEFAULT_APPEARANCE } from "@/lib/theme";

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
  const reset = fd.get("intent") === "reset";
  await tx(async (c) => {
    const put = (k: string, v: string) =>
      c.query("INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [k, v]);
    if (reset) {
      const d = DEFAULT_APPEARANCE;
      await put("ui_theme", d.theme); await put("ui_custom_color", d.custom); await put("ui_sidebar", d.sidebar);
      await put("ui_radius", d.radius); await put("ui_button", d.button); await put("ui_btn_style", d.btnStyle);
      await put("ui_bg", d.bg); await put("ui_card", d.card);
      return;
    }
    for (const [k, vals] of Object.entries(APPEARANCE_KEYS)) {
      const v = String(fd.get(k) ?? "");
      if ((vals as readonly string[]).includes(v)) await put(k, v);
    }
    const color = String(fd.get("ui_custom_color") ?? "");
    if (/^#[0-9a-f]{6}$/i.test(color)) await put("ui_custom_color", color.toLowerCase());
  });
  revalidatePath("/", "layout");
  redirect("/settings?ok=1");
}

export async function insertSampleAction() {
  const me = await requireAdmin();
  const { insertSampleData } = await import("@/lib/sample");
  await insertSampleData(me.uid);
  revalidatePath("/", "layout");
  redirect("/settings?sample=created");
}

export async function resetSampleAction() {
  await requireAdmin();
  const { deleteSampleData } = await import("@/lib/sample");
  await deleteSampleData();
  revalidatePath("/", "layout");
  redirect("/settings?sample=deleted");
}

export async function saveProfile(fd: FormData) {
  const me = await requireUser();
  await q("UPDATE users SET full_name = $2, phone = $3 WHERE id = $1",
    [me.uid, String(fd.get("full_name") ?? "").trim(), String(fd.get("phone") ?? "").trim()]);
  redirect("/settings?ok=1");
}
