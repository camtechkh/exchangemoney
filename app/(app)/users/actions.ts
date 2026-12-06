"use server";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { q } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function saveUser(fd: FormData) {
  const me = await requireAdmin();
  const id = Number(fd.get("id") || 0);
  const username = s(fd, "username").toLowerCase();
  const role = s(fd, "role") === "admin" ? "admin" : "staff";
  const active = fd.get("active") === "on" || id === me.uid;
  const pw = s(fd, "password");
  if (!username) redirect("/users?err=1");
  if (id) {
    await q("UPDATE users SET username=$2, full_name=$3, role=$4, active=$5, phone=$6 WHERE id=$1",
      [id, username, s(fd, "full_name"), id === me.uid ? "admin" : role, active, s(fd, "phone")]);
    if (pw) await q("UPDATE users SET password_hash=$2 WHERE id=$1", [id, await bcrypt.hash(pw, 10)]);
  } else {
    if (!pw) redirect("/users?err=1");
    const ex = await q("SELECT 1 FROM users WHERE lower(username)=$1", [username]);
    if (ex.length) redirect("/users?err=dup");
    await q("INSERT INTO users (username, password_hash, full_name, role, active, phone) VALUES ($1,$2,$3,$4,$5,$6)",
      [username, await bcrypt.hash(pw, 10), s(fd, "full_name"), role, active, s(fd, "phone")]);
  }
  revalidatePath("/users");
  redirect("/users?ok=1");
}

export async function deleteUser(fd: FormData) {
  const me = await requireAdmin();
  const id = Number(fd.get("id"));
  if (id === me.uid) redirect("/users");
  await q("DELETE FROM users WHERE id=$1", [id]);
  revalidatePath("/users");
  redirect("/users");
}
