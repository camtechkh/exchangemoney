"use client";
import { useRouter } from "next/navigation";
import { useT } from "./I18nProvider";

export function LangToggle({ className = "" }: { className?: string }) {
  const { lang } = useT();
  const router = useRouter();
  function set(l: "kh" | "en") {
    document.cookie = `lang=${l}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }
  return (
    <div className={`inline-flex rounded-lg border border-line bg-white p-0.5 text-xs ${className}`}>
      {(["kh", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => set(l)}
          className={`rounded-md px-2 py-1 font-medium ${lang === l ? "bg-brand-500 text-white" : "text-ink-2"}`}
        >
          {l === "kh" ? "ខ្មែរ" : "EN"}
        </button>
      ))}
    </div>
  );
}
