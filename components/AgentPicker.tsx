"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";

export type PickAgent = { id: number; code: string; full_name: string; phone: string; country_code: string | null };

export function AgentPicker({
  agents, value, onChange, placeholder, invalid,
}: { agents: PickAgent[]; value: number | null; onChange: (id: number | null) => void; placeholder: string; invalid?: boolean }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [hi, setHi] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const selected = agents.find((a) => a.id === value) || null;

  useEffect(() => {
    const h = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const list = useMemo(() => {
    const k = text.trim().toLowerCase();
    const f = k
      ? agents.filter((a) => a.code.toLowerCase().includes(k) || a.full_name.toLowerCase().includes(k) || a.phone.includes(k))
      : agents;
    return f.slice(0, 50);
  }, [agents, text]);

  function pick(a: PickAgent) {
    onChange(a.id);
    setText("");
    setOpen(false);
  }

  return (
    <div ref={box} className="relative">
      <div className={`input flex items-center gap-2 ${invalid ? "border-red-400" : ""}`} onClick={() => setOpen(true)}>
        {selected && !open ? (
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="font-mono text-xs text-ink-2">{selected.code}</span>
            <span className="truncate font-medium">{selected.full_name}</span>
            <span className="ml-auto text-xs text-ink-2">{selected.country_code}</span>
          </div>
        ) : (
          <input
            autoFocus={open}
            value={text}
            onChange={(e) => { setText(e.target.value); setOpen(true); setHi(0); }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, list.length - 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
              else if (e.key === "Enter") { e.preventDefault(); if (list[hi]) pick(list[hi]); }
              else if (e.key === "Escape") setOpen(false);
            }}
            placeholder={selected ? selected.full_name : placeholder}
            className="min-w-0 flex-1 bg-transparent outline-none"
          />
        )}
        {selected ? (
          <button type="button" onClick={(e) => { e.stopPropagation(); onChange(null); setOpen(true); }} className="text-ink-2"><X size={16} /></button>
        ) : (
          <ChevronDown size={16} className="text-ink-2" />
        )}
      </div>
      {open && (
        <ul className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-line bg-white py-1 shadow-lg">
          {list.length === 0 && <li className="px-3 py-2 text-sm text-ink-2">—</li>}
          {list.map((a, i) => (
            <li
              key={a.id}
              onMouseDown={(e) => { e.preventDefault(); pick(a); }}
              onMouseEnter={() => setHi(i)}
              className={`flex cursor-pointer items-center gap-2 px-3 py-2 text-sm ${i === hi ? "bg-brand-50" : ""}`}
            >
              <span className="w-16 shrink-0 font-mono text-xs text-ink-2">{a.code}</span>
              <span className="truncate font-medium">{a.full_name}</span>
              <span className="ml-auto shrink-0 text-xs text-ink-2">{a.phone} {a.country_code}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
