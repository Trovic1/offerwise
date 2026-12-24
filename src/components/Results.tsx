"use client";

import type { Offer, OfferMath, Verdict } from "@/lib/finance";
import { usd } from "@/lib/format";
import { CountUp } from "./fx/effects";

const label = (o: Offer, i: number) => o.school.trim() || `Offer ${i + 1}`;

export function VerdictCard({ verdict, offers, math }: { verdict: Verdict; offers: Offer[]; math: Map<string, OfferMath> }) {
  if (verdict.kind === "empty") {
    return (
      <section className="rounded-2xl border border-dashed border-line p-6 text-center text-muted">
        Add the cost of attendance for at least two schools to see which offer is better.
      </section>
    );
  }
  if (verdict.kind === "single") {
    return (
      <section className="rounded-2xl border border-dashed border-line p-6 text-center text-muted">
        One offer in. Add another to compare.
      </section>
    );
  }

  const i = offers.findIndex((o) => o.id === verdict.id);
  const j = offers.findIndex((o) => o.id === verdict.runnerUp);
  const best = offers[i];
  const next = offers[j];
  const b = math.get(best.id)!;

  const reasons: string[] = [];
  if (verdict.lessDebt > 50) reasons.push(`${usd(verdict.lessDebt)} less debt when you graduate`);
  else if (verdict.lessDebt < -50) reasons.push(`${usd(-verdict.lessDebt)} more debt, but much less cash out of pocket`);
  if (verdict.lowerMonthly > 5) reasons.push(`${usd(verdict.lowerMonthly)} a month less in loan payments`);
  const cashDiff = math.get(next.id)!.cashTotal - b.cashTotal;
  if (cashDiff > 50) reasons.push(`${usd(cashDiff)} less paid out of pocket while in school`);

  return (
    <section key={best.id} className="rise overflow-hidden rounded-2xl bg-ink p-6 text-paper sm:p-8" aria-live="polite">
      <p className="text-sm font-medium text-paper/70">
        {verdict.close ? "Close call" : "The better offer"}
      </p>
      <h2 className="mt-2 font-display text-2xl leading-tight sm:text-4xl">Go with {label(best, i)}</h2>
      <p className="mt-3 max-w-2xl text-lg text-paper/85">
        It costs you <CountUp value={verdict.saves} format={usd} className="font-medium text-white" /> less over the whole degree than {label(next, j)}
        , counting what you pay while in school and every loan payment after.
      </p>
      {reasons.length > 0 && (
        <ul className="mt-4 space-y-1 text-paper/85">
          {reasons.map((r) => (
            <li key={r} className="flex gap-2">
              <svg aria-hidden viewBox="0 0 16 16" className="mt-1 h-4 w-4 shrink-0 text-[#8fd1a8]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
              </svg>
              {r}
            </li>
          ))}
        </ul>
      )}
      {verdict.close && (
        <p className="mt-4 text-sm text-paper/60">Under 5% apart. Fit, major and outcomes should decide this one.</p>
      )}
    </section>
  );
}

type Row = { key: keyof OfferMath; label: string; lowerIsBetter: boolean; note?: string };

const ROWS: Row[] = [
  { key: "coa", label: "Cost of attendance, year 1", lowerIsBetter: true },
  { key: "netPriceYear1", label: "Net price, year 1", lowerIsBetter: true },
  { key: "netPriceTotal", label: "Net price, whole degree", lowerIsBetter: true },
  { key: "cashTotal", label: "Paid out of pocket", lowerIsBetter: true },
  { key: "debtAtGrad", label: "Debt at graduation", lowerIsBetter: true },
  { key: "monthly", label: "Monthly loan payment", lowerIsBetter: true },
  { key: "trueCost", label: "True total cost", lowerIsBetter: true },
];

export function Comparison({ offers, math }: { offers: Offer[]; math: Map<string, OfferMath> }) {
  const shown = offers.filter((o) => (math.get(o.id)?.coa ?? 0) > 0);
  if (shown.length < 2) return null;

  // The lowest value, or NaN when every school ties (then nothing is highlighted).
  const best = (key: keyof OfferMath) => {
    const vals = shown.map((o) => math.get(o.id)![key] as number);
    const min = Math.min(...vals);
    return Math.max(...vals) - min < 0.5 ? NaN : min;
  };

  return (
    <section className="rounded-2xl border border-line bg-card">
      <h2 className="px-5 pt-5 font-display text-2xl">Side by side</h2>

      {/* Desktop / tablet: table */}
      <div className="hidden overflow-x-auto p-5 md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left">
              <th className="py-2 pr-4 font-normal text-muted" />
              {shown.map((o) => (
                <th key={o.id} className="py-2 pr-4 text-right font-medium">
                  {label(o, offers.indexOf(o))}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => {
              const min = best(r.key);
              return (
                <tr key={r.key} className={`border-b border-line/70 last:border-0 ${r.key === "trueCost" ? "font-medium" : ""}`}>
                  <td className="py-2.5 pr-4 text-muted">{r.label}</td>
                  {shown.map((o) => {
                    const v = math.get(o.id)![r.key] as number;
                    const isBest = Math.abs(v - min) < 0.5;
                    return (
                      <td key={o.id} className={`num py-2.5 pr-4 text-right ${isBest ? "text-win" : ""}`}>
                        {usd(v)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Phone: one block per measure */}
      <div className="space-y-4 p-5 md:hidden">
        {ROWS.map((r) => {
          const min = best(r.key);
          return (
            <div key={r.key}>
              <div className="text-[13px] font-medium text-muted">{r.label}</div>
              <ul className="mt-1 divide-y divide-line/70">
                {shown.map((o) => {
                  const v = math.get(o.id)![r.key] as number;
                  const isBest = Math.abs(v - min) < 0.5;
                  return (
                    <li key={o.id} className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
                      <span className="truncate">{label(o, offers.indexOf(o))}</span>
                      <span className={`num shrink-0 ${isBest ? "font-medium text-win" : ""}`}>{usd(v)}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
