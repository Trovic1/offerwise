"use client";

import type { PlanSummary } from "@/lib/gradbuddy";
import { usd } from "@/lib/format";

export type PlanState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; error: string; field?: string; closest?: (string | { value: string; label: string })[] }
  | { status: "done"; plan: PlanSummary; key: string };

export function PlanPanel({ state, stale, onRetry }: { state: PlanState; stale: boolean; onRetry: () => void }) {
  if (state.status === "idle") return null;

  if (state.status === "loading") {
    return (
      <div className="mt-4 border-t border-dashed border-line pt-4" aria-busy="true">
        <div className="shimmer-text text-sm">Asking GradBuddy for a loan plan…</div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="skeleton h-12 rounded-lg" />
          <div className="skeleton h-12 rounded-lg" />
        </div>
        <div className="skeleton mt-3 h-4 w-4/5 rounded" />
        <div className="skeleton mt-2 h-4 w-3/5 rounded" />
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="rise shake mt-4 rounded-lg border border-debt/40 bg-debt-soft p-3 text-sm" role="alert">
        <p className="text-debt">{state.error}</p>
        {state.closest && state.closest.length > 0 && (
          <p className="mt-1 text-muted">
            Did you mean:{" "}
            {state.closest
              .slice(0, 3)
              .map((c) => (typeof c === "string" ? c : c.label))
              .join(", ")}
            ?
          </p>
        )}
        <button onClick={onRetry} className="press mt-2 font-medium underline underline-offset-2">
          Try again
        </button>
      </div>
    );
  }

  const p = state.plan;
  return (
    <div className={`rise mt-4 border-t border-dashed border-line pt-4 transition-opacity ${stale ? "opacity-50" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-muted">GradBuddy loan plan</span>
        {stale && <span className="text-xs text-gold">Numbers changed. Run it again.</span>}
      </div>

      {p.kind === "no-loans" ? (
        <p className="mt-2 text-sm">{p.title}</p>
      ) : p.kind === "no-plan" ? (
        <div className="mt-2 text-sm">
          <p className="font-medium text-debt">{p.title}</p>
          {p.reason && <p className="mt-1 text-muted">{p.reason}</p>}
          {p.fixes.slice(0, 2).map((f) => (
            <p key={f.title} className="mt-2">
              <span className="font-medium">{f.title}.</span> {f.amount ?? f.body}
            </p>
          ))}
        </div>
      ) : (
        <>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <div>
              <div className="num text-xl">{usd(p.totalBorrowed)}</div>
              <div className="text-xs text-muted">to borrow, covering the full gap</div>
            </div>
            <div>
              <div className="num text-xl">{p.monthly != null ? usd(p.monthly) : "–"}</div>
              <div className="text-xs text-muted">
                a month{p.incomeSharePct != null && `, ${p.incomeSharePct}% of pay`}
              </div>
            </div>
          </div>
          <p className="mt-3 text-sm leading-snug">{p.lead}</p>
          {p.salary ? (
            <p className="mt-1 text-xs text-muted">Expected first-year pay: {usd(p.salary)}</p>
          ) : null}
        </>
      )}

      <a
        href={p.link}
        target="_blank"
        rel="noopener noreferrer"
        className="group mt-3 inline-flex items-center gap-1 text-sm font-medium"
      >
        <span className="bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_1px] bg-left-bottom bg-no-repeat transition-[background-size] duration-200 group-hover:bg-[length:100%_1px]">
          Open the full plan on GradBuddy
        </span>
        <span className="transition-transform duration-200 group-hover:translate-x-1" aria-hidden>
          →
        </span>
      </a>
    </div>
  );
}
