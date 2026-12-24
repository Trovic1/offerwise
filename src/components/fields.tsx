"use client";

import { useId, useState } from "react";
import { grouped, parseMoney } from "@/lib/format";

export function MoneyField({
  label,
  value,
  onChange,
  hint,
  invalid,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  hint?: string;
  invalid?: boolean;
}) {
  const id = useId();
  const [text, setText] = useState(grouped(value));
  const [focused, setFocused] = useState(false);


  return (
    <label htmlFor={id} className="block">
      <span className="flex items-baseline justify-between gap-2 text-[13px] text-muted">
        <span>{label}</span>
        {hint && <span className="text-[11px]">{hint}</span>}
      </span>
      <span
        className={`mt-1 flex items-center rounded-lg border bg-white px-3 transition-colors focus-within:border-ink ${
          invalid ? "border-debt" : "border-line"
        }`}
      >
        <span className="text-muted">$</span>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          className="num w-full bg-transparent py-2 pl-1 text-[15px] outline-none"
          value={focused ? text : grouped(value)}
          placeholder="0"
          onFocus={() => {
            setText(grouped(value));
            setFocused(true);
          }}
          onBlur={() => setFocused(false)}
          onChange={(e) => {
            setText(e.target.value);
            onChange(parseMoney(e.target.value));
          }}
        />
      </span>
    </label>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="flex items-baseline justify-between text-sm">
        <span>{label}</span>
        <span className="num font-medium">{display}</span>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full cursor-pointer"
      />
    </div>
  );
}

/** Checkbox whose tick draws itself. */
export function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer select-none items-center gap-2 text-[13px]">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        className={`grid h-4 w-4 place-items-center rounded border transition-colors duration-200 peer-focus-visible:outline-2 peer-focus-visible:outline-ink ${
          checked ? "border-ink bg-ink" : "border-line bg-white"
        }`}
        aria-hidden
      >
        <svg viewBox="0 0 12 12" className="h-3 w-3">
          <path
            d="M2.5 6.2 5 8.6 9.6 3.6"
            fill="none"
            stroke="white"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="12"
            strokeDashoffset={checked ? 0 : 12}
            style={{ transition: "stroke-dashoffset 250ms ease-out" }}
          />
        </svg>
      </span>
      {children}
    </label>
  );
}
