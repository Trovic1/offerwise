# OfferWise build plan

**Contest:** Cosmo Hacks on Devpost, College+ division ($400 / $200 / $100), plus GradBuddy's $200 Best Overall for projects that help students decide how to pay for school.
**Judging:** creativity, functionality, technical implementation, impact and theme fit, presentation (20 points each).
**Deadline:** Monday, January 18, 2027, 11:00 PM Lagos time (22:00 UTC). **Target: submit Sunday, January 17.**
**Rule:** the build must start on or after December 19, 2026. Work started December 24, 2026.

## Day by day

| Date | Day | Goal | Done when |
|---|---|---|---|
| Dec 24 | Thu | Core app: offer cards, math, verdict, what-if sliders, GradBuddy API routes, loading and error states, phone layout, README, this plan | `npm run dev` works and the example compares three schools with real GradBuddy plans ✅ |
| Dec 25 | Fri | Light day. Agree the design plan (look, fonts, colours, the one special moment) | Design plan approved |
| Dec 26 | Sat | Git init, public GitHub repo, first Vercel deploy | Live link works on a phone |
| Dec 27 | Sun | Design pass part 1: the look from the approved plan, type, colour, spacing | Desktop and phone screenshots look finished |
| Dec 28 | Mon | Design pass part 2: the special moment, micro-interactions, reduced-motion fallbacks | Every button, field and state has a transition |
| Dec 29 | Tue | Offer-letter paste: parse pasted text into tuition, housing, other, grants, loans | Pasting three real-format sample letters fills the right fields |
| Dec 30 | Wed | Offer-letter paste: edge cases (per-semester amounts, work-study, Parent PLUS, totals vs. lines), a review step before filling | Wrong guesses can be fixed before they land |
| Dec 31 | Thu | Light day. Fix anything found while testing the paste feature | |
| Jan 1 | Fri | Holiday | |
| Jan 2 | Sat | Smarter verdict: flag loans over federal limits, Parent PLUS in an offer, grants that don't renew, payment over 10% of expected pay | Verdict explains the "why" in one line each |
| Jan 3 | Sun | Share a comparison: link or image a student can send to family | A parent can open the comparison without typing anything |
| Jan 4 | Mon | Tests for `finance.ts` and the paste parser; fix bugs | Tests pass in CI or locally |
| Jan 5 | Tue | Accessibility pass: keyboard, screen reader labels, contrast | Whole flow works with keyboard only |
| Jan 6 | Wed | Performance and polish: slow network, GradBuddy down, empty states | Every failure has a clear message |
| Jan 7 | Thu | Get two or three real students or parents to try it; write down what confused them | Notes from at least two people |
| Jan 8 | Fri | Fix what testers hit | |
| Jan 9 | Sat | Buffer / stretch: compare loan plans across schools in one chart | |
| Jan 10 | Sun | Feature freeze. README screenshots (2 to 4), final copy | README is complete |
| Jan 11 | Mon | Write the Devpost story: inspiration, what it does, how it's built, challenges, what's next | Draft saved on Devpost |
| Jan 12 | Tue | Record the video (script below) | Raw takes recorded |
| Jan 13 | Wed | Edit the video, add captions, keep it under 3 minutes | Final video uploaded (YouTube, unlisted or public) |
| Jan 14 | Thu | Full check: live link, repo public, README, AI use section, video link | Checklist below all ticked |
| Jan 15 | Fri | Buffer for anything that slipped | |
| Jan 16 | Sat | Final deploy and a last phone test | |
| **Jan 17** | **Sun** | **Submit on Devpost** (College+ division, GradBuddy prize opted in) | Submission confirmed |
| Jan 18 | Mon | Spare day only. Deadline 11 PM Lagos | |

## Submission checklist

- [ ] Live link on Vercel works on desktop and phone
- [ ] Public GitHub repo with README, setup steps, AI use section, MIT license
- [ ] Commits dated on or after December 19, 2026
- [ ] Video 2 to 3 minutes, public or unlisted link
- [ ] Devpost: College+ division chosen, GradBuddy Best Overall prize selected
- [ ] Screenshots on Devpost
- [ ] GradBuddy API use explained (what we send, what we show)

## Video outline (2 to 3 minutes)

**0:00–0:15 · Hook**
"Hi, I'm Victory, competing in the College+ division." Then: "This is OfferWise. When college aid offers arrive, every letter looks different, and the school with the scariest sticker price can be the cheapest one. OfferWise tells you which offer really costs less."

**0:15–0:35 · The problem**
Show two real-looking award letters side by side. Point out the different words: cost of attendance, net price, "aid" that is really loans. Most students compare sticker prices or total aid, and both can be wrong.

**0:35–1:20 · Demo: compare offers**
- Press "Try an example": University of Minnesota, UW-Madison, Carleton.
- Point at Carleton: $99,477 sticker price, but $89,301 in grants, so year one costs about $10,000.
- Show the verdict card and the side-by-side table: net price, debt at graduation, monthly payment, true total cost.
- Say what "true total cost" means: what you pay in school plus every loan payment after.

**1:20–1:50 · Demo: what-if**
Drag the sliders: interest rate up, repay over 20 years instead of 10, five years to graduate instead of four. Untick "Grants renew every year" on one school and watch the verdict change.

**1:50–2:25 · Demo: GradBuddy loan plan**
Press "Get GradBuddy loan plans". Show the loading state, then each plan: total to borrow, suggested monthly payment as a share of expected pay for the major. Show UW-Madison, where GradBuddy says no plan fits and suggests fixes. Open one "full plan on GradBuddy" link.

**2:25–2:45 · How it's built**
Next.js, TypeScript and Tailwind. The math runs in the browser so sliders are instant. GradBuddy's Plan API is called from Next.js API routes with the offer's real costs and grants. Works on phones. (Show the phone layout for two seconds.) If ready: paste an offer letter and watch it fill in.

**2:45–3:00 · Close**
"Picking a college is a big money decision, often the first one. OfferWise makes the numbers clear before you sign. Thanks for watching."

### Recording tips

- Record at 1080p, browser zoomed so numbers are readable.
- Clear the browser's saved offers before recording (press Clear).
- Do one take per section, then cut together.
