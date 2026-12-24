"use client";

import { coa, type Offer, type OfferMath } from "@/lib/finance";
import { usd } from "@/lib/format";
import { CollegePicker } from "./CollegePicker";
import { CountUp, useTilt } from "./fx/effects";
import { LetterPaste } from "./LetterPaste";
import { PriceTag } from "./fx/PriceTag";
import { Check, MoneyField } from "./fields";
import { PlanPanel, type PlanState } from "./PlanPanel";

export function OfferCard({
  offer,
  math,
  index,
  isWinner,
  compareReady,
  plan,
  planStale,
  missingCollege,
  canRemove,
  onChange,
  onRemove,
  onRetryPlan,
}: {
  offer: Offer;
  math: OfferMath;
  index: number;
  isWinner: boolean;
  compareReady: boolean;
  plan: PlanState;
  planStale: boolean;
  missingCollege: boolean;
  canRemove: boolean;
  onChange: (patch: Partial<Offer>) => void;
  onRemove: () => void;
  onRetryPlan: () => void;
}) {
  const total = coa(offer);
  const tilt = useTilt<HTMLElement>(4);
  return (
    <div className="rise" style={{ animationDelay: `${index * 60}ms` }}>
    <article
      ref={tilt}
      className={`relative flex h-full flex-col rounded-2xl border bg-card p-4 transition-colors duration-300 sm:p-5 ${
        isWinner ? "border-win" : "border-line"
      }`}
    >
      <header className="mb-3 flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-muted">Offer {index + 1}</span>
        <div className="flex items-center gap-2">
          {isWinner && <span className="rise rounded-full bg-win px-2 py-0.5 text-xs font-medium text-white">Best deal</span>}
          {canRemove && (
            <button
              onClick={onRemove}
              className="press grid h-7 w-7 place-items-center rounded-full text-muted hover:bg-paper hover:text-ink"
              aria-label={`Remove offer ${index + 1}`}
            >
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          )}
        </div>
      </header>

      <div className={missingCollege ? "shake" : ""}>
        <CollegePicker
          name={offer.school}
          collegeId={offer.collegeId}
          invalid={missingCollege}
          onPick={(school, collegeId) => onChange({ school, collegeId })}
        />
        {missingCollege && <p className="rise mt-1 text-xs text-debt">Pick the school from the list to get a loan plan.</p>}
      </div>

      <LetterPaste school={offer.school} onFill={onChange} />

      {total > 0 && (
        <div className="mt-4">
          <PriceTag sticker={total} real={math.netPriceYear1} armed={compareReady} delay={index * 220} />
        </div>
      )}

      <fieldset className="mt-4">
        <legend className="mb-2 text-sm font-medium">Cost of attendance, per year</legend>
        <div className="grid grid-cols-2 gap-3">
          <MoneyField label="Tuition & fees" value={offer.tuition} onChange={(v) => onChange({ tuition: v })} />
          <MoneyField label="Housing & food" value={offer.housing} onChange={(v) => onChange({ housing: v })} />
          <MoneyField label="Books & other" value={offer.other} onChange={(v) => onChange({ other: v })} />
          <div className="flex flex-col justify-end">
            <span className="text-[13px] text-muted">Total</span>
            <span className="num mt-1 py-2 text-[15px] font-medium">{usd(total)}</span>
          </div>
        </div>
      </fieldset>

      <fieldset className="mt-4">
        <legend className="mb-2 text-sm font-medium">Aid offered, per year</legend>
        <div className="grid grid-cols-2 gap-3">
          <MoneyField label="Grants & scholarships" value={offer.grants} onChange={(v) => onChange({ grants: v })} />
          <MoneyField label="Loans" value={offer.loans} onChange={(v) => onChange({ loans: v })} />
        </div>
        <div className="mt-3">
          <Check checked={offer.grantsRenew} onChange={(v) => onChange({ grantsRenew: v })}>
            Grants renew every year
          </Check>
        </div>
      </fieldset>

      {total > 0 && (
        <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl bg-paper p-3 text-sm">
          <dt className="text-muted">Debt at graduation</dt>
          <dd className={`text-right ${math.debtAtGrad > 0 ? "text-debt" : ""}`}>
            <CountUp value={math.debtAtGrad} format={usd} />
          </dd>
          <dt className="text-muted">Monthly payment</dt>
          <dd className="text-right">
            <CountUp value={math.monthly} format={usd} />
          </dd>
        </dl>
      )}

      <PlanPanel state={plan} stale={planStale} onRetry={onRetryPlan} />
    </article>
    </div>
  );
}
