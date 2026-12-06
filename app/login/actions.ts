"use server";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { q1 } from "@/lib/db";
import { SESSION_COOKIE, signSession } from "@/lib/session";

export async function loginAction(_: unknown, fd: FormData) {
  const username = String(fd.get("username") || "").trim().toLowerCase();
  const password = String(fd.get("password") || "");
  const u = await q1<{ id: number; username: string; password_hash: string; full_name: string; role: "admin" | "staff"; active: boolean }>(
    "SELECT id, username, password_hash, full_name, role, active FROM users WHERE lower(username) = $1",
    [username]
  );
  if (!u || !u.active || !(await bcrypt.compare(password, u.password_hash))) {
    return { error: true };
  }
  const token = await signSession({ uid: u.id, username: u.username, name: u.full_name || u.username, role: u.role });
  const c = await cookies();
  c.set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 12 });
  redirect("/");
}

export async function logoutAction() {
  const c = await cookies();
  c.delete(SESSION_COOKIE);
  redirect("/login");
}
