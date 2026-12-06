"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { q, tx } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function saveCountries(fd: FormData) {
  await requireAdmin();
  const codes = fd.getAll("code").map(String);
  await tx(async (c) => {
    for (const code of codes) {
      await c.query(
        "UPDATE countries SET name_kh=$2, name_en=$3, region=$4, currency_code=$5, active=$6 WHERE code=$1",
        [code, s(fd, `name_kh_${code}`), s(fd, `name_en_${code}`), s(fd, `region_${code}`), s(fd, `cur_${code}`) || null, fd.get(`active_${code}`) === "on"]
      );
    }
  });
  revalidatePath("/countries");
  redirect("/countries?ok=1");
}

export async function addCountry(fd: FormData) {
  await requireAdmin();
  const code = s(fd, "code").toUpperCase().slice(0, 3);
  if (!code) redirect("/countries");
  await q(
    `INSERT INTO countries (code, name_kh, name_en, region, currency_code) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (code) DO NOTHING`,
    [code, s(fd, "name_kh"), s(fd, "name_en"), s(fd, "region"), s(fd, "currency_code") || null]
  );
  revalidatePath("/countries");
  redirect("/countries?ok=1");
}

export async function deleteCountry(fd: FormData) {
  await requireAdmin();
  const code = String(fd.get("id"));
  const used = await q<{ n: number }>("SELECT count(*)::int n FROM agents WHERE country_code=$1", [code]);
  if (used[0].n > 0) redirect("/countries?err=used");
  await q("DELETE FROM countries WHERE code = $1", [code]);
  revalidatePath("/countries");
  redirect("/countries");
}
