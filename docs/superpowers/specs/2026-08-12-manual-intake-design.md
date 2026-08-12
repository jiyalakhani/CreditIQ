# Manual Applicant Intake — Design Spec

**Date** 2026-08-12
**Status** Approved for implementation planning
**Builds on** `docs/superpowers/specs/2026-08-12-creditiq-design.md` (the engine/data model this feature reuses unchanged) and the `lender-intake-flow` UI (loan type → borrower picker → decision).

---

## 1. Goal

Add a second, additive intake path: alongside the existing curated-persona flow, a lender can type in a real applicant's details by hand and get a genuine decision from the same `decide()` engine — no new scoring logic, no mock data involved once submitted.

**Hard constraint:** the existing sample-borrower flow (`LoanTypeStep` → `BorrowerIntake` → decision) does not change in any way — same components, same `/api/decisions` endpoint, same behavior. This is purely additive.

## 2. Architecture

**New backend route:** `POST /api/decisions/manual`. Accepts a JSON body containing `requested_product` (sent automatically by the frontend — it's already known from Step 1's loan-type choice, the user never types or picks it again) plus the ~23 curated fields below. The route derives `segment` from `requested_product` server-side using the same mapping used everywhere else in the engine (`personal_loan` → `A`, `business_loan` → `D`), assembles a full `RawApplicant` object (curated fields from the request, everything else defaulted — see §4), passes it straight to `decide()`, and persists the result via the existing `saveDecision`. `decide()` already performs its own zod validation as step 1 of its pipeline and returns a clean `reject` Decision with `VAL_SCHEMA_INVALID`/`VAL_SEGMENT_PRODUCT_MISMATCH` on bad input — the route does not duplicate that validation.

The existing `POST /api/decisions` route is not modified.

**New frontend component:** `ManualIntakeForm.tsx`, replacing `BorrowerIntake` only on the manual path. Reuses `DecisionPanel`, `ReasonCodesList`, `WaterfallTrace` unchanged — both paths converge on the same decision screen fed the same `Decision` shape.

**New API client function:** `submitManualDecision(applicant: ManualApplicantInput): Promise<Decision>` in `api.ts`, alongside (not replacing) `submitDecision`.

## 3. Flow

```
Step 1: Loan type (LoanTypeStep — unchanged)
   │
Step 2 (NEW): "Choose a sample borrower" | "Enter applicant details manually"
   │                                              │
   ▼                                              ▼
Step 3a: BorrowerIntake (unchanged)      Step 3b: ManualIntakeForm (NEW)
   │                                              │
   └──────────────────┬───────────────────────────┘
                       ▼
         Step 4: Decision screen (unchanged: DecisionPanel,
                  ReasonCodesList, WaterfallTrace)
```

`App.tsx`'s `step` union gains two values: `'mode'` (the new Step 2 chooser) and `'manual-intake'`. A new `mode: 'sample' | 'manual' | null` state variable tracks which path was chosen, so "back" navigation and "start a new application" reset correctly for both paths. The existing `'loan-type'`, `'intake'`, `'decision'` steps and their handlers are untouched.

## 4. Form fields

23 curated inputs, matching exactly what `BorrowerIntake` already displays for sample borrowers today — nothing new is exposed, nothing existing is hidden:

| Section | Fields |
|---|---|
| Loan request | amount requested, tenure requested, purpose (dropdown), applicant age |
| Credit bureau | bureau score (blank = no bureau hit), active tradelines, credit history age, live overdue amount, worst delay in 12m, suit filed (checkbox), settlement in 24m (checkbox), utilization now, utilization 3m ago, enquiries in 30d, distinct lenders in 30d, existing monthly EMIs |
| Banking | avg monthly inflow (6m), inflow volatility, insufficient-funds bounces (6m) |
| Employment *(segment A only)* | employer category (dropdown), EPFO employment vintage, avg monthly salary credit, salary regularity |
| Business *(segment D only)* | GST registration vintage, late GST filings in 12m, declared annual turnover, avg monthly business inflow, business inflow volatility |

Plus one UI-only field, **applicant name** (free text, optional) — used only to build a friendly `applicant_id` and label on the decision screen; not part of the engine's scoring inputs.

**Fields defaulted, not exposed** (matches the "curated" scope decision — these are real `RawApplicant` fields the engine reads, just not asked for here):
- `technical_bounce_count_6m` → `0`
- `signature_mismatch_bounce_count_6m` → `0`
- `delinquency_events` → `[]`
- `gst_filing_profile.total_filings_12m` → `12` (segment D only; `late_filings_12m` comes from the form)

**`delinquency_events: []` is not a neutral default the way the other three are, and this is a known, accepted v1 limitation, not an oversight.** `delinquency_recency` is one of the two heaviest shared scoring factors (±70 points, spec §5) — unlike the technical/signature bounce counts, which the design spec's parent document already establishes carry near-zero signal. The form's `max_dpd_12m` field ("worst delay in last 12 months") only feeds the `BUR_RECENT_SEVERE_DELINQ` gate (fails at ≥90 days); it does not feed the score. So a manually-entered applicant with a real but sub-90-day delinquency (e.g. 60 days late) is scored identically on this factor to a spotless one — up to 2–3 grade bands better than an equivalent sample persona carrying the same history as a real `delinquency_events` entry. This asymmetry was surfaced in the final review and deliberately kept as-is (not derived from `max_dpd_12m`, not exposed as a new form field) to keep the curated form short for the intended live-demo use case. Revisit if this path is ever used for real underwriting decisions rather than demonstrations.

`segment` and `requested_product` are never *asked* in the form — the frontend sends `requested_product` automatically (carried in `App.tsx`'s existing `product` state from Step 1) and the backend derives `segment` from it, exactly as they already are for the sample-borrower path.

`applicant_id` is generated server-side as `manual-<slugified name or "applicant">-<timestamp>`, guaranteeing no collision with persona IDs (all of which use a `<word>-<word>` scheme with no `manual-` prefix) or with other manual submissions.

## 5. Error handling

Client-side: standard HTML constraints (`required`, `type="number"`, sensible `min`) on every numeric/required field, applied inline via the form component — not a parallel validation layer. This catches the large majority of mistakes before submit.

Server-side: none beyond what `decide()` already does. A payload that fails the shared zod schema (e.g. a missing required field that slipped past HTML validation) comes back as a normal `reject` Decision with `VAL_SCHEMA_INVALID` and its existing customer-safe sentence, rendered by the unchanged `DecisionPanel`/`ReasonCodesList` exactly like any other rejection. No new error UI is built.

Network/HTTP failures (API unreachable, non-2xx) are handled the same way the existing sample-borrower path already handles them in `App.tsx` — same `error` state, same message pattern.

## 6. Testing

New test in `packages/api/src/routes.test.ts` (the file, not the framework, follows its existing `node:test` pattern): `POST /api/decisions/manual` with a complete, valid Segment A payload returns a real decision (outcome present, reason codes present); a payload missing a required field returns a clean `reject` with `VAL_SCHEMA_INVALID`, not a 500.

No existing test is modified. `packages/ui` continues to have no automated test suite in v1 (unchanged from the current spec) — verified manually in a browser, same as the rest of the UI.

## 7. Out of scope

- Editing/removing the curated persona list — untouched.
- Client-side replication of the zod schema's full validation rules (range checks beyond basic HTML constraints, cross-field checks like segment/product matching) — `decide()`'s existing validation is the single source of truth.
- Persisting or listing manual submissions differently from persona decisions — they go through the same `saveDecision`/`decisions` table.
- A field to manually enter delinquency event history — deferred per the curated-scope decision in §4.
