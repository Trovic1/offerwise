# OfferWise

**Put your college financial aid offers side by side and see which one really costs less.**

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-38bdf8?logo=tailwindcss&logoColor=white)
![GradBuddy Plan API](https://img.shields.io/badge/loan%20plans-GradBuddy%20Plan%20API-1f6b47)
![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey)

**Live: [offerwise-xi.vercel.app](https://offerwise-xi.vercel.app)** · [Open the example](https://offerwise-xi.vercel.app/?example=1) · Built for Cosmo Hacks (College+ division)

| Desktop | Phone |
|---|---|
| <img src="docs/desktop.jpg" alt="OfferWise on desktop comparing three schools" width="560"> | <img src="docs/phone.jpg" alt="OfferWise on a phone" width="220"> |

Aid letters are hard to compare. One school lists a $99,000 sticker price and a huge grant, another a lower price and mostly loans, and every letter uses different words. OfferWise turns each offer into the same few numbers, picks the better deal, and asks GradBuddy how to actually pay for it.

## What it does

- **Enter each offer**: cost of attendance (tuition, housing, books), grants and scholarships, and loans. Up to four schools.
- **Or paste the letter**: copy the text of an aid letter or award page into a card and OfferWise finds the grants, loans and costs in it. It handles Fall/Spring/Total tables and PDF copies, leaves out totals, work-study, Parent PLUS and suggested private loans (each with the reason), and shows every line it found so you can turn any off before filling in. The letter is read in your browser and never sent anywhere.
- **See the real numbers**: net price, money out of pocket, debt at graduation (with interest built up in school), the monthly payment and the true total cost of the degree.
- **Get a clear verdict**: which offer is better, by how much, and why. Close calls are called close.
- **Play what-if**: sliders for the interest rate, repayment years, years to graduate and yearly cost increases. Everything updates instantly.
- **Get a real loan plan**: for each school, OfferWise asks [GradBuddy's Plan API](https://plan.gradbuddy.io/openapi.yaml) for an optimized plan: what to borrow from which loans, the suggested monthly payment as a share of expected pay for your major, and a link that opens the full plan on GradBuddy. If no plan fits, it says so and shows GradBuddy's fixes.
- Works on phones, remembers your offers in the browser, and has loading and error states for every network call.

## Design

The look comes from a printed aid letter with a paper price tag clipped to it: off-white paper, dark ink, green for the better offer, red for debt, Fraunces for headings and Geist for everything else.

- **The sticker price shatters.** Each offer opens with its sticker price on a paper tag. Once there are two offers to compare, the tag breaks into shards and falls away to show what you really pay. Tap the price to break it again. 28 shards on a laptop, 14 on a phone, a plain fade with reduced motion.
- **Liquid glass** on the sticky header and, on phones, a glass dock at the bottom that holds the what-if sliders over the results.
- Small things: cards tilt toward the cursor, numbers count up, the plan button says what it is doing, confetti only when every plan comes back, errors shake and toasts can be swiped away, the school search clears with a dissolve. Cursor effects are off on touch screens, and all motion respects reduced-motion settings.

## How it works

```
Browser (React)                   Next.js API routes                 GradBuddy Plan API
─────────────────                 ──────────────────                 ──────────────────
offer math, verdict,  ──fetch──▶  /api/colleges?q=   ──(cached 1d)─▶ GET  /v1/colleges
what-if sliders                   /api/majors        ──(cached 1d)─▶ GET  /v1/majors?view=families
(src/lib/finance.ts)              /api/plan          ─────────────▶  POST /v1/plan
```

- The comparison math runs in the browser (`src/lib/finance.ts`), so sliders feel instant.
- The offer-letter reader (`src/lib/letter.ts`) is plain rules, not AI: it finds each dollar amount, skips years, zip codes and ID numbers, and sorts the line by its words.
- GradBuddy is only called from the server (`src/lib/gradbuddy.ts`), with a named `partner`, its own `User-Agent`, timeouts, and friendly messages for every error the spec lists (400 with `field`/`closest`, 429, 503 `solver_timeout`/`overloaded`, 500).
- The plan request sends the offer's real costs and aid: `tuition`, `room_and_board`, `other_expenses`, and the grants as one `scholarships` row (which replaces GradBuddy's own grant estimate), plus `graduation_time`, `tuition_increase_rate`, `parent_contribution` and `student_employment_contribution`. GradBuddy estimates the rest, like starting salary and loan options.
- The college list (about 4,000 schools) is fetched once a day on the server and searched there, so the browser never downloads 1.4 MB.

### Assumptions in the math

- The loans in an offer repeat every year; grants repeat unless you untick "Grants renew every year".
- Costs rise by the slider's rate each year (3% by default); grants stay flat.
- Interest builds from the day each loan is paid out until six months after graduation (like an unsubsidized federal loan), then the debt is repaid with a fixed monthly payment at the slider's rate (6.52%, the 2026–27 federal undergraduate rate, by default).
- "True total cost" = everything paid out of pocket during school + every loan payment after.

## Run it locally

Requires Node.js 20 or newer.

```bash
git clone https://github.com/Trovic1/offerwise.git
cd offerwise
npm install
npm run dev
```

Open http://localhost:3000 and press **Try an example** (or open http://localhost:3000/?example=1). No API keys are needed: GradBuddy's Plan API is free and keyless.

```bash
npm run build   # production build
npm run lint    # ESLint
```

### Example data

The example compares three Minnesota schools for a Minnesota student with a $60,000 family income, majoring in Economics. Costs and grants are GradBuddy's own estimates for each school (Plan API version 2026.11.09); the $5,500 loan is the federal Direct Loan limit for a first-year dependent student. They are estimates, not real award letters.

## Project layout

```
src/
  app/
    page.tsx                 the app (add ?example=1 to open the example)
    api/colleges/route.ts    college search (GradBuddy /v1/colleges, cached)
    api/majors/route.ts      major list (GradBuddy /v1/majors, cached)
    api/plan/route.ts        loan plan for one offer (GradBuddy /v1/plan)
  components/                offer cards, college picker, verdict, comparison, sliders
    fx/                      price-tag shatter, glass, count-up, tilt, toasts, confetti
  lib/
    finance.ts               net price, debt, payments, verdict
    gradbuddy.ts             server-only GradBuddy client
    examples.ts              example offers
```

## AI use

OfferWise was built with help from Claude (Anthropic), used through Claude Code as a coding assistant:

- **Code:** Claude scaffolded the Next.js app and wrote most of the first version of the code: the comparison math, the API routes, the GradBuddy client and the React components.
- **API integration:** Claude read GradBuddy's OpenAPI spec and probed the live API to get the real field names, defaults and error shapes before writing the client.
- **Design:** Claude built the look and effects from my design plan and my own website rules, then checked them with a design-review tool that screenshots the app at desktop, tablet and phone widths and measures it, and fixed what it found.
- **Offer-letter reader:** Claude wrote the rules that sort letter lines into grants, loans and costs, and tested them on several letter layouts. No AI runs in the app.
- **Testing:** Claude ran the app in a browser, clicked through the example, checked the phone layout and the API error paths, and fixed the bugs it found.
- **Writing:** Claude drafted this README and the build plan.

I chose the idea, the features and the scope, made the product decisions, and reviewed and tested the result. The app itself does not call any AI model at runtime: every number comes from the math in `src/lib/finance.ts` or from GradBuddy's Plan API.

## License

[MIT](LICENSE)
