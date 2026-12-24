"use client";

import { useId, useMemo, useRef, useState } from "react";
import type { Offer } from "@/lib/finance";
import { usd } from "@/lib/format";
import { readLetter, toFill, type Kind } from "@/lib/letter";
import { useToast } from "./fx/Toasts";

const KIND: Record<Kind, string> = {
  grant: "Grant",
  loan: "Loan",
  tuition: "Tuition",
  housing: "Housing",
  other: "Other cost",
  skip: "Not counted",
};

const FIELD: [keyof ReturnType<typeof toFill>, string][] = [
  ["grants", "Grants"],
  ["loans", "Loans"],
  ["tuition", "Tuition"],
  ["housing", "Housing"],
  ["other", "Other costs"],
];

/** Paste the text of an aid letter; the grants, loans and costs fill themselves in. */
export function LetterPaste({ school, onFill }: { school: string; onFill: (patch: Partial<Offer>) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [toggles, setToggles] = useState<Record<number, boolean>>({});
  const area = useRef<HTMLTextAreaElement>(null);
  const panelId = useId();
  const toast = useToast();

  const read = useMemo(() => readLetter(text), [text]);
  const items = read.items.map((it) => (it.id in toggles ? { ...it, on: toggles[it.id] } : it));
  const fill = toFill(items);
  const filled = FIELD.filter(([k]) => fill[k] !== undefined);

  const toggle = (id: number, on: boolean) => setToggles((t) => ({ ...t, [id]: on }));

  const apply = () => {
    const patch: Partial<Offer> = { ...fill };
    if (read.renew !== null) patch.grantsRenew = read.renew;
    onFill(patch);
    setOpen(false);
    setText("");
    setToggles({});
    toast(`Filled in ${school || "this offer"} from the letter. Check the numbers against it.`);
  };

  return (
    <div className="mt-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen(!open);
          if (!open) requestAnimationFrame(() => area.current?.focus());
        }}
        className="press group inline-flex items-center gap-1.5 rounded-full py-1 text-[13px] text-muted transition-colors hover:text-ink"
      >
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden>
          <path d="M4 2.5h5.5L12 5v8.5H4z" />
          <path d="M6 7.5h4M6 10h4" strokeLinecap="round" />
        </svg>
        {open ? "Close the letter" : "Paste your offer letter"}
      </button>

      <div id={panelId} className="dock-body" data-open={open}>
        <div>
          <div className="mt-2 rounded-xl bg-paper p-3">
            <label className="block text-[13px] text-muted" htmlFor={`${panelId}-text`}>
              Copy the text of your aid letter or award page and paste it here. It is read on this device and never sent anywhere.
            </label>
            <textarea
              id={`${panelId}-text`}
              ref={area}
              tabIndex={open ? 0 : -1}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setToggles({});
              }}
              rows={5}
              placeholder={"Federal Pell Grant   $4,820\nDirect Subsidized Loan   $3,500\nTuition and fees   $18,975"}
              className="mt-2 w-full resize-y rounded-lg border border-line bg-white px-3 py-2 text-sm leading-relaxed outline-none transition-colors placeholder:text-muted/70 focus:border-ink"
            />

            {text.trim() && items.length === 0 && (
              <p className="rise mt-2 text-[13px] text-muted">No dollar amounts found yet. Paste the part of the letter that lists the aid.</p>
            )}

            {items.length > 0 && (
              <div className="rise mt-3">
                <ul className="space-y-1.5" aria-label="Amounts found in the letter">
                  {items.map((it) => (
                    <li key={it.id}>
                      <label className={`flex cursor-pointer items-start gap-2 text-[13px] ${it.on ? "" : "text-muted"}`}>
                        <input
                          type="checkbox"
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--color-ink)]"
                          checked={it.on}
                          disabled={it.kind === "skip"}
                          onChange={(e) => toggle(it.id, e.target.checked)}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate" title={it.label}>
                            {it.label}
                          </span>
                          <span className={`text-xs ${it.kind === "grant" ? "text-win" : it.kind === "loan" ? "text-debt" : "text-muted"}`}>
                            {KIND[it.kind]}
                            {it.note && <span className="text-muted"> · {it.note}</span>}
                          </span>
                        </span>
                        <span className={`num shrink-0 ${it.on ? "" : "line-through"}`}>{usd(it.amount)}</span>
                      </label>
                    </li>
                  ))}
                </ul>

                {(read.perTerm || read.renew !== null) && (
                  <p className="mt-2 text-xs text-muted">
                    {read.perTerm && "Fall and spring amounts were added up for the year. "}
                    {read.renew === true && "The letter says the grants renew. "}
                    {read.renew === false && "The letter says the grants are for this year only. "}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                  <p className="text-[13px]">
                    {filled.length ? (
                      filled.map(([k, name], i) => (
                        <span key={k}>
                          {i > 0 && <span className="text-muted"> · </span>}
                          {name} <span className="num font-medium">{usd(fill[k]!)}</span>
                        </span>
                      ))
                    ) : (
                      <span className="text-muted">Nothing counted yet.</span>
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={apply}
                    disabled={!filled.length}
                    className="press rounded-full bg-ink px-4 py-1.5 text-[13px] font-medium text-white transition-opacity disabled:opacity-40"
                  >
                    Fill in
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
