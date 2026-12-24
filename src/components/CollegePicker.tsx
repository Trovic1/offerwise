"use client";

import { useEffect, useId, useRef, useState } from "react";

type Hit = { id: string; name: string; city: string; state: string; sector: string; bachelors: boolean };

export function CollegePicker({
  name,
  collegeId,
  onPick,
  invalid,
}: {
  name: string;
  collegeId: string | null;
  onPick: (school: string, id: string | null) => void;
  invalid?: boolean;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [hits, setHits] = useState<Hit[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const [active, setActive] = useState(0);
  const [typed, setTyped] = useState(false);
  const [ghost, setGhost] = useState<{ text: string; n: number } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const clear = () => {
    setGhost({ text: name, n: Date.now() });
    setTimeout(() => setGhost(null), 450);
    setTyped(false);
    setHits([]);
    setOpen(false);
    onPick("", null);
    input.current?.focus();
  };
  const q = name;

  useEffect(() => {
    const term = q.trim();
    if (!typed || term.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/colleges?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        setHits(j.colleges);
        setActive(0);
        setState("idle");
      } catch (e) {
        if ((e as Error).name !== "AbortError") setState("error");
      }
    }, 220);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, typed]);

  // A matched school shows as a wrapping title; click it to search again.
  const [editing, setEditing] = useState(false);
  const showTitle = !!collegeId && !editing && !ghost;

  const pick = (h: Hit) => {
    setEditing(false);
    setTyped(false);
    setOpen(false);
    onPick(h.name, h.id);
  };

  return (
    <div className="relative">
      <div
        className={`relative flex items-center gap-2 rounded-lg border bg-white px-3 transition-colors focus-within:border-ink ${
          invalid ? "border-debt" : "border-line"
        }`}
      >
        {ghost && (
          <span key={ghost.n} aria-hidden className="dissolve inset-y-0 left-3 flex items-center font-display text-lg">
            {ghost.text}
          </span>
        )}
        {showTitle && (
          <button
            type="button"
            onClick={() => {
              setEditing(true);
              requestAnimationFrame(() => input.current?.select());
            }}
            className="min-w-0 flex-1 py-2 text-left font-display text-lg leading-snug"
            aria-label={`School: ${name}. Change school`}
          >
            {name}
          </button>
        )}
        <input
          ref={input}
          hidden={showTitle}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-label="School"
          placeholder="Search for a school"
          className="w-full bg-transparent py-2 font-display text-lg outline-none placeholder:font-sans placeholder:text-base placeholder:text-muted"
          value={q}
          onChange={(e) => {
            const v = e.target.value;
            setTyped(true);
            setOpen(true);
            if (v.trim().length < 2) {
              setHits([]);
              setState("idle");
            } else setState("loading");
            onPick(v, null);
          }}
          onFocus={() => q.trim().length >= 2 && typed && setOpen(true)}
          onBlur={() =>
            setTimeout(() => {
              setOpen(false);
              setEditing(false);
            }, 120)
          }
          onKeyDown={(e) => {
            if (!open || hits.length === 0) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, hits.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              pick(hits[active]);
            } else if (e.key === "Escape") setOpen(false);
          }}
        />
        {collegeId ? (
          <span title="Matched to GradBuddy's college list" className="shrink-0 text-win" aria-label="Matched">
            <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
            </svg>
          </span>
        ) : state === "loading" ? (
          <span className="h-3 w-3 shrink-0 animate-spin rounded-full border-2 border-line border-t-ink" aria-label="Searching" />
        ) : null}
        {name && (
          <button
            type="button"
            onClick={clear}
            className="press -mr-1 grid h-6 w-6 shrink-0 place-items-center rounded-full text-muted hover:bg-paper hover:text-ink"
            aria-label="Clear school"
          >
            <svg viewBox="0 0 16 16" className="h-3 w-3" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        )}
      </div>

      {open && (hits.length > 0 || state === "error" || (state === "idle" && q.trim().length >= 2)) && (
        <ul id={listId} role="listbox" className="menu-in absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-line bg-white py-1 shadow-lg">
          {state === "error" && <li className="px-3 py-2 text-sm text-debt">Couldn&apos;t search schools right now.</li>}
          {state === "idle" && hits.length === 0 && <li className="px-3 py-2 text-sm text-muted">No school by that name.</li>}
          {hits.map((h, i) => (
            <li
              key={h.id}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(h);
              }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer px-3 py-2 ${i === active ? "bg-paper" : ""}`}
            >
              <div className="text-sm">{h.name}</div>
              <div className="text-xs text-muted">
                {h.city}, {h.state} · {h.sector}
                {!h.bachelors && " · no bachelor's"}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
