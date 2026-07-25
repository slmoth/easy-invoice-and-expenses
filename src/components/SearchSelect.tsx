"use client";

import { useMemo, useState } from "react";

export type SearchOption = { id: string; label: string; sublabel?: string };

/**
 * Touch-friendly "pick one from a list" control: a filter box plus a list of
 * tappable rows, instead of a native <select> which is awkward to search
 * through on a phone once the list is more than a handful of items (e.g.
 * a few hundred customers).
 */
export function SearchSelect({
  options,
  value,
  onChange,
  placeholder,
}: {
  options: SearchOption[];
  value: string | null;
  onChange: (id: string) => void;
  placeholder: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const selected = options.find((o) => o.id === value) || null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options.slice(0, 25);
    return options.filter((o) => o.label.toLowerCase().includes(q)).slice(0, 25);
  }, [options, query]);

  if (!open && selected) {
    return (
      <button
        type="button"
        className="field-input flex w-full items-center justify-between text-left"
        onClick={() => setOpen(true)}
      >
        <span>{selected.label}</span>
        <span className="text-xs text-brand-600">Change</span>
      </button>
    );
  }

  return (
    <div className="relative">
      <input
        type="text"
        className="field-input"
        placeholder={placeholder}
        value={query}
        autoFocus={open}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => setOpen(true)}
      />
      {open ? (
        <div className="absolute z-10 mt-1 max-h-64 w-full overflow-auto rounded-md border border-line bg-white shadow-lg">
          {filtered.length === 0 ? (
            <p className="px-3 py-2 text-sm text-ink-muted">No matches.</p>
          ) : (
            filtered.map((o) => (
              <button
                key={o.id}
                type="button"
                className="block w-full px-3 py-2.5 text-left text-sm active:bg-surface-2"
                onClick={() => {
                  onChange(o.id);
                  setQuery("");
                  setOpen(false);
                }}
              >
                <div>{o.label}</div>
                {o.sublabel ? <div className="text-xs text-ink-muted">{o.sublabel}</div> : null}
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
