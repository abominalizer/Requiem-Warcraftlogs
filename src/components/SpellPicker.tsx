"use client";

import { useEffect, useRef, useState } from "react";
import { abilityIconUrl } from "@/lib/format";

type Option = { name: string; icon?: string; id: number };

/**
 * Spell dropdown with icons (a native <select> can't show images). Submits as the form field `name`
 * through a hidden input, so the surrounding GET form keeps working.
 */
export function SpellPicker({ name, options, defaultValue }: { name: string; options: Option[]; defaultValue?: string }) {
  const [value, setValue] = useState(defaultValue ?? "");
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.name === value);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const shown = filter ? options.filter((o) => o.name.toLowerCase().includes(filter.toLowerCase())) : options;

  const pick = (o: Option) => {
    setValue(o.name);
    setOpen(false);
    setFilter("");
  };

  return (
    <div ref={ref} className="relative">
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex min-w-64 items-center gap-2 rounded-lg border border-line bg-panel-2 px-3 py-2 text-left text-sm outline-none focus:border-accent"
      >
        {current ? <Icon icon={current.icon} /> : null}
        <span className={`flex-1 ${current ? "" : "text-muted"}`}>{current?.name ?? "Choose a spell…"}</span>
        <span className="text-xs text-muted">▾</span>
      </button>
      {open && (
        <div className="absolute z-30 mt-1 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-line bg-panel-2 shadow-xl">
          {options.length > 8 && (
            <input
              autoFocus
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (shown[0]) pick(shown[0]);
                }
              }}
              placeholder="Search…"
              className="w-full border-b border-line bg-transparent px-3 py-2 text-sm outline-none"
            />
          )}
          <ul className="max-h-80 overflow-y-auto py-1">
            {shown.map((o) => (
              <li key={o.name}>
                <button
                  type="button"
                  onClick={() => pick(o)}
                  className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-panel ${o.name === value ? "text-accent" : ""}`}
                >
                  <Icon icon={o.icon} />
                  {o.name}
                </button>
              </li>
            ))}
            {shown.length === 0 && <li className="px-3 py-2 text-sm text-muted">No match</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

function Icon({ icon }: { icon?: string }) {
  const url = abilityIconUrl(icon);
  if (!url) return <span className="inline-block h-5 w-5 rounded-sm bg-line" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" width={20} height={20} className="rounded-sm" loading="lazy" />;
}
