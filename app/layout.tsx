import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "@fontsource/kantumruy-pro/400.css";
import "@fontsource/kantumruy-pro/500.css";
import "@fontsource/kantumruy-pro/600.css";
import "@fontsource/kantumruy-pro/700.css";
import "./globals.css";
import { getLang } from "@/lib/i18n-server";
import { FONT_SCALES, DEFAULT_APPEARANCE, readAppearance, themeCss, type FontScale } from "@/lib/theme";
import { getSettings } from "@/lib/data";

export const metadata: Metadata = {
  title: "MoneyX — ប្រព័ន្ធប្ដូរប្រាក់ & ផ្ញើប្រាក់",
  description: "Money exchange & remittance management",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  appleWebApp: { capable: true, title: "MoneyX", statusBarStyle: "default" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#17549e" };

async function appearanceCss() {
  try {
    return themeCss(readAppearance(await getSettings()));
  } catch {
    return themeCss(DEFAULT_APPEARANCE); // មុនពេលមានមូលដ្ឋានទិន្នន័យ
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [lang, c, css] = await Promise.all([getLang(), cookies(), appearanceCss()]);
  const fsKey = (c.get("fs")?.value ?? "m") as FontScale;
  const fs = FONT_SCALES[fsKey] ?? 1;
  return (
    <html lang={lang === "kh" ? "km" : "en"} style={{ ["--fs" as string]: String(fs) }}>
      <head>
        <style id="appearance" dangerouslySetInnerHTML={{ __html: css }} />
      </head>
      <body className="font-sans">{children}</body>
    </html>
  );
}
