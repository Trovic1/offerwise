"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { computeOffer, DEFAULT_ASSUMPTIONS, isFilled, verdict as pickVerdict, type Assumptions, type Offer } from "@/lib/finance";
import { EXAMPLE_OFFERS, EXAMPLE_PROFILE } from "@/lib/examples";
import { pct, uid, usd } from "@/lib/format";
import { OfferCard } from "./OfferCard";
import { Comparison, VerdictCard } from "./Results";
import { MoneyField, Slider } from "./fields";
import type { PlanState } from "./PlanPanel";
import { confetti, CursorRing, GlassBadge, GlassFilter, Headline, ScrollProgress, useHeroLight, useMagnetic } from "./fx/effects";
import { useToast } from "./fx/Toasts";

type Profile = { state: string; familyIncome: number; major: string; familyPerYear: number; workPerYear: number };

const STATES =
  "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY PR".split(" ");

const blankOffer = (id: string = uid()): Offer => ({
  id,
  school: "",
  collegeId: null,
  tuition: 0,
  housing: 0,
  other: 0,
  grants: 0,
  grantsRenew: true,
  loans: 0,
});

const BLANK_PROFILE: Profile = { state: "", familyIncome: 0, major: "", familyPerYear: 0, workPerYear: 0 };
const STORE = "offerwise:v1";
const MAX_OFFERS = 4;
const GRADBUDDY_SPEC = "https://plan.gradbuddy.io/openapi.yaml";

function planKey(o: Offer, p: Profile, a: Assumptions) {
  return JSON.stringify([o.collegeId, o.tuition, o.housing, o.other, o.grants, o.grantsRenew, p, a.years, a.growth]);
}

export function OfferWise() {
  const [offers, setOffers] = useState<Offer[]>(() => [blankOffer("start-1"), blankOffer("start-2")]);
  const [profile, setProfile] = useState<Profile>(BLANK_PROFILE);
  const [assume, setAssume] = useState<Assumptions>(DEFAULT_ASSUMPTIONS);
  const [plans, setPlans] = useState<Record<string, PlanState>>({});
  const [missing, setMissing] = useState<Set<string>>(new Set());
  const [shakeKey, setShakeKey] = useState(0);
  const [majors, setMajors] = useState<{ name: string }[] | null>(null);
  const [majorsError, setMajorsError] = useState(false);
  const [runState, setRunState] = useState<"idle" | "running" | "done">("idle");
  const [hydrated, setHydrated] = useState(false);
  const [showProfileErrors, setShowProfileErrors] = useState(false);
  const toast = useToast();
  const runBtn = useMagnetic<HTMLButtonElement>(0.2);
  const exampleBtn = useMagnetic<HTMLButtonElement>(0.25);
  const hero = useHeroLight<HTMLElement>();
  const doneTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Restore the last session (localStorage only exists in the browser, so this runs after hydration).
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (new URLSearchParams(window.location.search).has("example")) {
      setOffers(EXAMPLE_OFFERS.map((o, i) => ({ ...o, id: `example-${i}` })));
      setProfile(EXAMPLE_PROFILE);
      setHydrated(true);
      return;
    }
    try {
      const s = JSON.parse(localStorage.getItem(STORE) ?? "null");
      if (s?.offers?.length) setOffers(s.offers);
      if (s?.profile) setProfile({ ...BLANK_PROFILE, ...s.profile });
      if (s?.assume) setAssume({ ...DEFAULT_ASSUMPTIONS, ...s.assume });
    } catch {
      /* ignore bad storage */
    }
    setHydrated(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (hydrated) localStorage.setItem(STORE, JSON.stringify({ offers, profile, assume }));
  }, [hydrated, offers, profile, assume]);

  useEffect(() => {
    fetch("/api/majors")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => setMajors(j.majors))
      .catch(() => setMajorsError(true));
  }, []);

  const math = useMemo(() => new Map(offers.map((o) => [o.id, computeOffer(o, assume)])), [offers, assume]);
  const verdict = useMemo(() => pickVerdict(offers, math), [offers, math]);

  const update = (id: string, patch: Partial<Offer>) => {
    setOffers((all) => all.map((o) => (o.id === id ? { ...o, ...patch } : o)));
    if ("collegeId" in patch && patch.collegeId) setMissing((m) => (m.has(id) ? new Set([...m].filter((x) => x !== id)) : m));
  };

  const reset = (next: Offer[], p: Profile) => {
    setOffers(next);
    setProfile(p);
    setAssume(DEFAULT_ASSUMPTIONS);
    setPlans({});
    setMissing(new Set());
    setShowProfileErrors(false);
    setRunState("idle");
  };
  const loadExample = () => reset(EXAMPLE_OFFERS.map((o) => ({ ...o, id: uid() })), EXAMPLE_PROFILE);
  const clearAll = () => reset([blankOffer(), blankOffer()], BLANK_PROFILE);

  const runOne = useCallback(
    async (o: Offer): Promise<boolean> => {
      const key = planKey(o, profile, assume);
      setPlans((p) => ({ ...p, [o.id]: { status: "loading" } }));
      try {
        const r = await fetch("/api/plan", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            collegeId: o.collegeId,
            major: profile.major,
            state: profile.state,
            familyIncome: profile.familyIncome,
            tuition: o.tuition,
            housing: o.housing,
            other: o.other,
            grants: o.grants,
            grantsRenew: o.grantsRenew,
            years: assume.years,
            growth: assume.growth,
            familyPerYear: profile.familyPerYear,
            workPerYear: profile.workPerYear,
          }),
        });
        const j = await r.json().catch(() => ({ error: "Unexpected answer from the server." }));
        if (!r.ok) {
          setPlans((p) => ({ ...p, [o.id]: { status: "error", error: j.error, field: j.field, closest: j.closest } }));
          return false;
        }
        setPlans((p) => ({ ...p, [o.id]: { status: "done", plan: j.plan, key } }));
        return true;
      } catch {
        setPlans((p) => ({ ...p, [o.id]: { status: "error", error: "You seem to be offline. Check your connection." } }));
        return false;
      }
    },
    [profile, assume],
  );

  const profileProblems = {
    state: !profile.state,
    familyIncome: profile.familyIncome <= 0,
    major: !profile.major,
  };

  const runAll = async () => {
    const filled = offers.filter(isFilled);
    const noCollege = filled.filter((o) => !o.collegeId).map((o) => o.id);
    setMissing(new Set(noCollege));
    const profileBad = Object.values(profileProblems).some(Boolean);
    setShowProfileErrors(profileBad);
    setShakeKey((k) => k + 1);
    if (profileBad) {
      toast("Add your home state, family income and major first.");
      return;
    }
    const ready = filled.filter((o) => o.collegeId);
    if (ready.length === 0) return;
    clearTimeout(doneTimer.current);
    setRunState("running");
    const results = await Promise.all(ready.map(runOne));
    const failed = results.filter((ok) => !ok).length;
    if (failed === 0 && noCollege.length === 0) {
      setRunState("done");
      confetti(runBtn.current);
      doneTimer.current = setTimeout(() => setRunState("idle"), 2400);
    } else {
      setRunState("idle");
      if (failed) toast(failed === 1 ? "One plan didn't come back. The card says why." : `${failed} plans didn't come back. Each card says why.`);
    }
  };

  const filledCount = offers.filter(isFilled).length;
  const compareReady = verdict.kind === "winner";
  const winnerName = compareReady ? offers.find((o) => o.id === verdict.id)?.school.trim() || "this offer" : "";
  const bad = (k: keyof typeof profileProblems) => showProfileErrors && profileProblems[k];

  return (
    <>
      <GlassFilter />
      <ScrollProgress />
      <CursorRing />

      {/* Sticky glass bar: the page scrolls under it */}
      <div className="sticky top-0 z-40 px-3 pt-3 sm:px-6">
        <nav className="glass glass-bend mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-full py-2 pl-5 pr-2">
          <span className="font-display text-lg">OfferWise</span>
          <div className="flex items-center gap-2">
            <span className="hidden md:inline-flex">
              <GlassBadge href={GRADBUDDY_SPEC}>Built with GradBuddy Plan API</GlassBadge>
            </span>
            <button onClick={clearAll} className="press rounded-full px-3 py-1.5 text-sm text-muted hover:text-ink">
              Clear
            </button>
            <button ref={exampleBtn} onClick={loadExample} className="press rounded-full bg-ink px-4 py-1.5 text-sm font-medium text-paper">
              Try an example
            </button>
          </div>
        </nav>
      </div>

      <main className="mx-auto w-full max-w-6xl px-4 pb-44 sm:px-6 lg:pb-24">
        <header ref={hero} className="hero pb-2 pt-10 sm:pt-16">
          <span className="blob left-[-80px] top-[-40px] h-64 w-64 bg-[#f1dfb8]/70" aria-hidden />
          <span className="blob b2 right-[10%] top-10 h-56 w-72 bg-[#d6e7da]/70" aria-hidden />
          <Headline lines={["Which aid offer", "really costs less?"]} className="max-w-3xl font-display text-[2.6rem] leading-[1.02] sm:text-7xl" />
          {compareReady ? (
            <p key={verdict.id} className="rise mt-5 max-w-2xl text-lg sm:text-xl">
              Go with <span className="font-medium">{winnerName}</span>. It costs <span className="num font-medium text-win">{usd(verdict.saves)}</span> less over the degree.{" "}
              <a href="#verdict" className="group whitespace-nowrap text-muted transition-colors hover:text-ink">
                See why <span className="inline-block transition-transform duration-200 group-hover:translate-y-0.5">↓</span>
              </a>
            </p>
          ) : (
            <p className="mt-5 max-w-2xl text-lg text-muted sm:text-xl">Add two aid offers and see what each one costs you, loans and all.</p>
          )}
        </header>

        {/* About the student */}
        <section key={`p${showProfileErrors ? shakeKey : 0}`} className="mt-8 grid grid-cols-2 gap-3 rounded-2xl border border-line bg-card p-4 sm:p-5 lg:grid-cols-5">
          <label className={`block ${bad("state") ? "shake" : ""}`}>
            <span className="text-[13px] text-muted">Home state</span>
            <select
              value={profile.state}
              onChange={(e) => setProfile({ ...profile, state: e.target.value })}
              className={`mt-1 w-full rounded-lg border bg-white px-3 py-2 text-[15px] ${bad("state") ? "border-debt" : "border-line"}`}
            >
              <option value="">Pick…</option>
              {STATES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <div className={bad("familyIncome") ? "shake" : ""}>
            <MoneyField label="Family income / yr" value={profile.familyIncome} invalid={bad("familyIncome")} onChange={(v) => setProfile({ ...profile, familyIncome: v })} />
          </div>
          <label className={`col-span-2 block lg:col-span-1 ${bad("major") ? "shake" : ""}`}>
            <span className="text-[13px] text-muted">Major</span>
            {majorsError ? (
              <input
                value={profile.major}
                onChange={(e) => setProfile({ ...profile, major: e.target.value })}
                placeholder="e.g. Economics"
                className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-[15px]"
              />
            ) : (
              <select
                value={profile.major}
                disabled={!majors}
                onChange={(e) => setProfile({ ...profile, major: e.target.value })}
                className={`mt-1 w-full rounded-lg border bg-white px-3 py-2 text-[15px] disabled:opacity-60 ${bad("major") ? "border-debt" : "border-line"}`}
              >
                <option value="">{majors ? "Pick…" : "Loading…"}</option>
                {profile.major && majors && !majors.some((m) => m.name === profile.major) && <option>{profile.major}</option>}
                {majors?.map((m) => (
                  <option key={m.name}>{m.name}</option>
                ))}
              </select>
            )}
          </label>
          <MoneyField label="Family can pay / yr" value={profile.familyPerYear} onChange={(v) => setProfile({ ...profile, familyPerYear: v })} />
          <MoneyField label="You can earn / yr" value={profile.workPerYear} onChange={(v) => setProfile({ ...profile, workPerYear: v })} />
        </section>

        {/* Offers */}
        <section className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {offers.map((o, i) => {
            const plan = plans[o.id] ?? { status: "idle" };
            return (
              <OfferCard
                key={`${o.id}-${missing.has(o.id) ? shakeKey : 0}`}
                offer={o}
                math={math.get(o.id)!}
                index={i}
                isWinner={compareReady && verdict.id === o.id}
                compareReady={compareReady}
                plan={plan}
                planStale={plan.status === "done" && plan.key !== planKey(o, profile, assume)}
                missingCollege={missing.has(o.id)}
                canRemove={offers.length > 1}
                onChange={(patch) => update(o.id, patch)}
                onRemove={() => setOffers((all) => all.filter((x) => x.id !== o.id))}
                onRetryPlan={() => runOne(o)}
              />
            );
          })}
          {offers.length < MAX_OFFERS && (
            <button
              onClick={() => setOffers((all) => [...all, blankOffer()])}
              className="press group grid min-h-40 place-items-center self-start rounded-2xl border border-dashed border-line text-muted hover:border-ink hover:text-ink"
            >
              <span className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-full border border-current text-lg transition-transform duration-200 group-hover:rotate-90">+</span>
                Add a school
              </span>
            </button>
          )}
        </section>

        <div className="mt-6">
          <button
            ref={runBtn}
            onClick={runAll}
            disabled={runState === "running" || filledCount === 0}
            aria-live="polite"
            className="press rounded-full bg-ink px-6 py-3 text-[15px] font-medium text-paper disabled:opacity-50"
          >
            <span className="swap overflow-hidden">
              <span data-on={runState === "idle"}>Get GradBuddy loan plans</span>
              <span data-on={runState === "running"}>Building loan plans…</span>
              <span data-on={runState === "done"}>Plans ready</span>
            </span>
          </button>
        </div>

        {/* Verdict + what-if */}
        <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_320px]">
          <div id="verdict" className="scroll-mt-24 space-y-6">
            <VerdictCard verdict={verdict} offers={offers} math={math} />
            <Comparison offers={offers} math={math} />
          </div>
          <aside className="hidden h-fit rounded-2xl border border-line bg-card p-5 lg:sticky lg:top-24 lg:block">
            <WhatIf assume={assume} setAssume={setAssume} />
          </aside>
        </div>

        <footer className="mt-16 flex flex-wrap items-center justify-between gap-4 text-sm text-muted">
          <span className="font-display text-base text-ink">OfferWise</span>
          <GlassBadge href={GRADBUDDY_SPEC}>Built with GradBuddy Plan API</GlassBadge>
        </footer>
      </main>

      <PhoneDock assume={assume} setAssume={setAssume} />
    </>
  );
}

function WhatIf({ assume, setAssume, compact }: { assume: Assumptions; setAssume: (a: Assumptions) => void; compact?: boolean }) {
  return (
    <div>
      {!compact && (
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-2xl">What if…</h2>
          <button onClick={() => setAssume(DEFAULT_ASSUMPTIONS)} className="press text-xs text-muted underline-offset-2 hover:text-ink hover:underline">
            Reset
          </button>
        </div>
      )}
      <div className={`${compact ? "" : "mt-5"} space-y-5`}>
        <Slider label="Loan interest rate" value={assume.rate} min={0.03} max={0.12} step={0.0025} display={pct(assume.rate, 2)} onChange={(rate) => setAssume({ ...assume, rate })} />
        <Slider label="Repay over" value={assume.term} min={5} max={25} step={1} display={`${assume.term} years`} onChange={(term) => setAssume({ ...assume, term })} />
        <Slider label="Years to graduate" value={assume.years} min={2} max={6} step={1} display={`${assume.years} years`} onChange={(years) => setAssume({ ...assume, years })} />
        <Slider label="Costs rise each year" value={assume.growth} min={0} max={0.08} step={0.005} display={pct(assume.growth)} onChange={(growth) => setAssume({ ...assume, growth })} />
      </div>
      <details className="group mt-5 text-sm">
        <summary className="flex cursor-pointer list-none items-center gap-1 text-muted hover:text-ink">
          <span className="transition-transform duration-200 group-open:rotate-90" aria-hidden>
            ›
          </span>
          How it&apos;s counted
        </summary>
        <ul className="rise mt-2 space-y-1.5 text-xs leading-relaxed text-muted">
          <li>The loans in each offer repeat every year. Grants do too, unless you untick them.</li>
          <li>Costs rise each year by the slider. Grants stay flat.</li>
          <li>Interest builds from when each loan is paid out until six months after you graduate, then you repay a fixed amount each month.</li>
          <li>True total cost is what you pay during school plus every loan payment after.</li>
          <li>These are estimates to compare offers, not financial advice.</li>
        </ul>
      </details>
    </div>
  );
}

/** Phones: the what-if sliders live in a glass dock at the bottom, over the results. */
function PhoneDock({ assume, setAssume }: { assume: Assumptions; setAssume: (a: Assumptions) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="fixed inset-x-3 bottom-3 z-40 lg:hidden">
      <div className="glass rounded-2xl">
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left">
          <span className="font-display text-lg">What if…</span>
          <span className="num flex items-center gap-2 text-xs text-muted">
            {pct(assume.rate, 2)} · {assume.term}y · {assume.years}y · {pct(assume.growth)}
            <svg viewBox="0 0 16 16" className={`h-4 w-4 transition-transform duration-300 ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
              <path d="M4 10l4-4 4 4" />
            </svg>
          </span>
        </button>
        <div className="dock-body" data-open={open}>
          <div>
            <div className="max-h-[60vh] overflow-y-auto px-4 pb-4">
              <WhatIf assume={assume} setAssume={setAssume} compact />
              <button onClick={() => setAssume(DEFAULT_ASSUMPTIONS)} className="press mt-3 text-xs text-muted underline underline-offset-2">
                Reset
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
