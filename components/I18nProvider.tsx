"use client";
import { createContext, useContext } from "react";
import { dicts, type Dict, type Lang } from "@/lib/i18n";

const Ctx = createContext<{ lang: Lang; t: Dict }>({ lang: "kh", t: dicts.kh });

export function I18nProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <Ctx.Provider value={{ lang, t: dicts[lang] }}>{children}</Ctx.Provider>;
}

export function useT() {
  return useContext(Ctx);
}
