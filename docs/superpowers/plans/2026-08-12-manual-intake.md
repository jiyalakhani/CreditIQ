# Manual Applicant Intake Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a second, additive applicant-intake path — a lender can type in a real applicant's details by hand and get a genuine decision from the existing `decide()` engine, without changing the current sample-borrower flow in any way.

**Architecture:** New backend route `POST /api/decisions/manual` builds a full `RawApplicant` from a curated ~23-field input and hands it straight to the unmodified `decide()`, which does its own validation. New frontend components (`IntakeModeStep`, `ManualIntakeForm`) insert one new choice screen after loan-type selection and converge back onto the unmodified decision screen. Every existing file that currently works stays byte-for-byte identical except `App.tsx` (wiring only) and `api.ts` (one new exported function, nothing removed).

**Tech Stack:** Same as the rest of the repo — TypeScript, Express, `node:test` for `packages/api`, React with no extra form library.

## Global Constraints

- `packages/engine` is not touched at all — this feature only adds new callers of the existing `decide()`.
- The existing `POST /api/decisions` route, `LoanTypeStep.tsx`, `BorrowerIntake.tsx`, `DecisionPanel.tsx`, `ReasonCodesList.tsx`, and `WaterfallTrace.tsx` are not modified — zero diff in those files.
- The new route does not duplicate `decide()`'s zod validation; a malformed manual submission must come back as a normal `reject` Decision with `VAL_SCHEMA_INVALID`, not an HTTP error.
- Fields excluded from the curated form are defaulted exactly as follows: `delinquency_events` → `[]`, `technical_bounce_count_6m` → `0`, `signature_mismatch_bounce_count_6m` → `0`, `gst_filing_profile.total_filings_12m` → `12`.
- `segment`/`requested_product` are never asked in the form — the frontend sends `requested_product` (already known from the loan-type step) and the backend derives `segment` from it (`personal_loan`→`A`, `business_loan`→`D`).
- Manual submissions' `applicant_id` is `manual-<slugified name or "applicant">-<timestamp>`, guaranteed not to collide with any persona ID (none of which start with `manual-`).

---

## File Structure

```
packages/
├── shared/src/types.ts                       # MODIFY: add ManualApplicantInput
├── api/src/
│   ├── manualIntake.ts                        # CREATE: pure RawApplicant builder
│   ├── manualIntake.test.ts                   # CREATE
│   ├── routes.ts                               # MODIFY: add POST /api/decisions/manual
│   └── routes.test.ts                          # MODIFY: add 2 tests
└── ui/src/
    ├── api.ts                                  # MODIFY: add submitManualDecision
    ├── App.tsx                                  # MODIFY: wire the new screens
    └── components/
        ├── IntakeModeStep.tsx                   # CREATE
        └── ManualIntakeForm.tsx                 # CREATE
```

---

### Task 1: Shared type + RawApplicant builder

**Files:**
- Modify: `packages/shared/src/types.ts`
- Create: `packages/api/src/manualIntake.ts`
- Test: `packages/api/src/manualIntake.test.ts`

**Interfaces:**
- Consumes: `RawApplicant`, `Segment`, `Product`, `EmployerCategory`, `LoanPurpose` (already in `packages/shared/src/types.ts`).
- Produces: `ManualApplicantInput` (exported from `@creditiq/shared`, auto-exported via `packages/shared/src/index.ts`'s existing `export * from './types.js'` — no index.ts change needed) and `buildRawApplicantFromManualInput(input: ManualApplicantInput, applicantId: string): RawApplicant` — consumed by Task 2's route and Task 3's UI form.

- [ ] **Step 1: Add `ManualApplicantInput` to `packages/shared/src/types.ts`**

Add this interface after the existing `RawApplicant` interface (after its closing `}`, before the `FeatureVector` interface):

```ts
/** Curated wire shape for the manual-intake form (packages/ui) → API (packages/api).
 *  A subset of RawApplicant's fields — the rest are defaulted server-side, see
 *  packages/api/src/manualIntake.ts. */
export interface ManualApplicantInput {
  requested_product: Product;
  applicant_name?: string;
  requested_amount: number;
  requested_tenure_months: number;
  loan_purpose: LoanPurpose;
  applicant_age_years: number;
  bureau_score: number | null;
  num_tradelines: number;
  credit_history_age_months: number;
  live_overdue_amount: number;
  max_dpd_12m: number;
  suit_filed: boolean;
  settlement_last_24m: boolean;
  credit_utilization_pct_current: number;
  credit_utilization_pct_3m_ago: number;
  num_enquiries_30d: number;
  num_distinct_lenders_30d: number;
  existing_monthly_obligations: number;
  avg_monthly_bank_inflow_6m: number;
  bank_inflow_volatility_pct: number;
  insufficient_funds_bounce_count_6m: number;
  employer_category?: EmployerCategory;
  epfo_employment_vintage_months?: number;
  salary_avg_monthly_credit?: number;
  salary_stability_pct?: number;
  gst_registration_vintage_months?: number;
  gst_late_filings_12m?: number;
  declared_annual_turnover?: number;
  business_avg_monthly_inflow?: number;
  business_volatility_pct?: number;
}
```

- [ ] **Step 2: Write the failing test `packages/api/src/manualIntake.test.ts`**

```ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildRawApplicantFromManualInput } from './manualIntake.js';
import type { ManualApplicantInput } from '@creditiq/shared';

const baseInput: ManualApplicantInput = {
  requested_product: 'personal_loan',
  applicant_name: 'Test Applicant',
  requested_amount: 500000,
  requested_tenure_months: 36,
  loan_purpose: 'other',
  applicant_age_years: 30,
  bureau_score: 780,
  num_tradelines: 4,
  credit_history_age_months: 60,
  live_overdue_amount: 0,
  max_dpd_12m: 0,
  suit_filed: false,
  settlement_last_24m: false,
  credit_utilization_pct_current: 25,
  credit_utilization_pct_3m_ago: 28,
  num_enquiries_30d: 1,
  num_distinct_lenders_30d: 1,
  existing_monthly_obligations: 4000,
  avg_monthly_bank_inflow_6m: 80000,
  bank_inflow_volatility_pct: 5,
  insufficient_funds_bounce_count_6m: 0,
  employer_category: 'govt_psu_listed',
  epfo_employment_vintage_months: 48,
  salary_avg_monthly_credit: 82000,
  salary_stability_pct: 95,
};

describe('buildRawApplicantFromManualInput', () => {
  it('builds a segment A applicant with employment fields populated and business fields null', () => {
    const raw = buildRawApplicantFromManualInput(baseInput, 'manual-test-1');
    assert.equal(raw.applicant_id, 'manual-test-1');
    assert.equal(raw.segment, 'A');
    assert.equal(raw.epfo_employment_vintage_months, 48);
    assert.equal(raw.employer_category, 'govt_psu_listed');
    assert.deepEqual(raw.salary_inflow_profile, { avg_monthly_credit: 82000, stability_pct: 95 });
    assert.equal(raw.gst_registration_vintage_months, null);
    assert.equal(raw.gst_filing_profile, null);
    assert.equal(raw.declared_annual_turnover, null);
    assert.equal(raw.business_inflow_profile, null);
  });

  it('builds a segment D applicant with business fields populated and employment fields null', () => {
    const input: ManualApplicantInput = {
      ...baseInput,
      requested_product: 'business_loan',
      employer_category: undefined,
      epfo_employment_vintage_months: undefined,
      salary_avg_monthly_credit: undefined,
      salary_stability_pct: undefined,
      gst_registration_vintage_months: 48,
      gst_late_filings_12m: 0,
      declared_annual_turnover: 1200000,
      business_avg_monthly_inflow: 85000,
      business_volatility_pct: 10,
    };
    const raw = buildRawApplicantFromManualInput(input, 'manual-test-2');
    assert.equal(raw.segment, 'D');
    assert.equal(raw.epfo_employment_vintage_months, null);
    assert.equal(raw.employer_category, null);
    assert.equal(raw.salary_inflow_profile, null);
    assert.equal(raw.gst_registration_vintage_months, 48);
    assert.deepEqual(raw.gst_filing_profile, { late_filings_12m: 0, total_filings_12m: 12 });
    assert.equal(raw.declared_annual_turnover, 1200000);
    assert.deepEqual(raw.business_inflow_profile, { avg_monthly_inflow: 85000, volatility_pct: 10 });
  });

  it('defaults excluded fields to clean/zero regardless of segment', () => {
    const raw = buildRawApplicantFromManualInput(baseInput, 'manual-test-3');
    assert.deepEqual(raw.delinquency_events, []);
    assert.equal(raw.technical_bounce_count_6m, 0);
    assert.equal(raw.signature_mismatch_bounce_count_6m, 0);
  });

  it('passes through an omitted active-segment field as undefined, not a coerced null', () => {
    const input: ManualApplicantInput = { ...baseInput, epfo_employment_vintage_months: undefined };
    const raw = buildRawApplicantFromManualInput(input, 'manual-test-4');
    assert.equal(raw.epfo_employment_vintage_months, undefined);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -w packages/api`
Expected: FAIL — `Cannot find module './manualIntake.js'`

- [ ] **Step 4: Write `packages/api/src/manualIntake.ts`**

```ts
import type { ManualApplicantInput, RawApplicant, Segment } from '@creditiq/shared';

/** Assembles a full RawApplicant from the curated manual-intake fields, defaulting
 *  everything the form doesn't ask for. Fields belonging to the applicant's OTHER
 *  segment are set to null; fields belonging to THEIR segment are passed through
 *  as-is (including `undefined`, if the caller omitted one) so a genuinely missing
 *  required field surfaces as decide()'s own VAL_SCHEMA_INVALID rather than being
 *  silently coerced into a valid-looking null. */
export function buildRawApplicantFromManualInput(input: ManualApplicantInput, applicantId: string): RawApplicant {
  const segment: Segment = input.requested_product === 'personal_loan' ? 'A' : 'D';

  return {
    applicant_id: applicantId,
    applicant_age_years: input.applicant_age_years,
    segment,
    requested_product: input.requested_product,
    bureau_score: input.bureau_score,
    num_tradelines: input.num_tradelines,
    credit_history_age_months: input.credit_history_age_months,
    live_overdue_amount: input.live_overdue_amount,
    max_dpd_12m: input.max_dpd_12m,
    suit_filed: input.suit_filed,
    settlement_last_24m: input.settlement_last_24m,
    num_enquiries_30d: input.num_enquiries_30d,
    num_distinct_lenders_30d: input.num_distinct_lenders_30d,
    credit_utilization_pct_current: input.credit_utilization_pct_current,
    credit_utilization_pct_3m_ago: input.credit_utilization_pct_3m_ago,
    delinquency_events: [],
    existing_monthly_obligations: input.existing_monthly_obligations,
    avg_monthly_bank_inflow_6m: input.avg_monthly_bank_inflow_6m,
    bank_inflow_volatility_pct: input.bank_inflow_volatility_pct,
    insufficient_funds_bounce_count_6m: input.insufficient_funds_bounce_count_6m,
    technical_bounce_count_6m: 0,
    signature_mismatch_bounce_count_6m: 0,
    epfo_employment_vintage_months: segment === 'A' ? (input.epfo_employment_vintage_months as number) : null,
    employer_category: segment === 'A' ? (input.employer_category as RawApplicant['employer_category']) : null,
    salary_inflow_profile:
      segment === 'A'
        ? { avg_monthly_credit: input.salary_avg_monthly_credit as number, stability_pct: input.salary_stability_pct as number }
        : null,
    gst_registration_vintage_months: segment === 'D' ? (input.gst_registration_vintage_months as number) : null,
    gst_filing_profile:
      segment === 'D'
        ? { late_filings_12m: input.gst_late_filings_12m as number, total_filings_12m: 12 }
        : null,
    declared_annual_turnover: segment === 'D' ? (input.declared_annual_turnover as number) : null,
    business_inflow_profile:
      segment === 'D'
        ? { avg_monthly_inflow: input.business_avg_monthly_inflow as number, volatility_pct: input.business_volatility_pct as number }
        : null,
    requested_amount: input.requested_amount,
    requested_tenure_months: input.requested_tenure_months,
    loan_purpose: input.loan_purpose,
  };
}
```

- [ ] **Step 5: Run tests, verify pass**

Run: `npm test -w packages/api`
Expected: 4 new tests passing (plus all existing `packages/api` tests still passing).

- [ ] **Step 6: Commit**

```bash
git add packages/shared/src/types.ts packages/api/src/manualIntake.ts packages/api/src/manualIntake.test.ts
git commit -m "feat: ManualApplicantInput type and RawApplicant builder"
```

---

### Task 2: API route

**Files:**
- Modify: `packages/api/src/routes.ts`
- Modify: `packages/api/src/routes.test.ts`

**Interfaces:**
- Consumes: `buildRawApplicantFromManualInput` (Task 1), `decide` and `saveDecision` (both already imported in `routes.ts`).
- Produces: `POST /api/decisions/manual` — consumed by Task 3's `submitManualDecision`.

- [ ] **Step 1: Write the failing tests** — append these two `it` blocks inside the existing `describe('routes', ...)` block in `packages/api/src/routes.test.ts`, after the last existing `it` block and before the closing `});`:

```ts
  it('POST /api/decisions/manual builds a real decision from a valid segment A payload', async () => {
    const res = await request(app).post('/api/decisions/manual').send({
      requested_product: 'personal_loan',
      applicant_name: 'Test Applicant',
      requested_amount: 500000,
      requested_tenure_months: 36,
      loan_purpose: 'other',
      applicant_age_years: 30,
      bureau_score: 780,
      num_tradelines: 4,
      credit_history_age_months: 60,
      live_overdue_amount: 0,
      max_dpd_12m: 0,
      suit_filed: false,
      settlement_last_24m: false,
      credit_utilization_pct_current: 25,
      credit_utilization_pct_3m_ago: 28,
      num_enquiries_30d: 1,
      num_distinct_lenders_30d: 1,
      existing_monthly_obligations: 4000,
      avg_monthly_bank_inflow_6m: 80000,
      bank_inflow_volatility_pct: 5,
      insufficient_funds_bounce_count_6m: 0,
      employer_category: 'govt_psu_listed',
      epfo_employment_vintage_months: 48,
      salary_avg_monthly_credit: 82000,
      salary_stability_pct: 95,
    });
    assert.strictEqual(res.status, 200);
    assert.notStrictEqual(res.body.score, null);
    assert.ok(res.body.applicant_id.startsWith('manual-test-applicant-'));
  });

  it('POST /api/decisions/manual with a missing required field returns a clean rejection, not a 500', async () => {
    const res = await request(app).post('/api/decisions/manual').send({
      requested_product: 'personal_loan',
      applicant_name: 'Incomplete Applicant',
      requested_amount: 500000,
      requested_tenure_months: 36,
      loan_purpose: 'other',
      applicant_age_years: 30,
      // bureau_score deliberately omitted
      num_tradelines: 4,
      credit_history_age_months: 60,
      live_overdue_amount: 0,
      max_dpd_12m: 0,
      suit_filed: false,
      settlement_last_24m: false,
      credit_utilization_pct_current: 25,
      credit_utilization_pct_3m_ago: 28,
      num_enquiries_30d: 1,
      num_distinct_lenders_30d: 1,
      existing_monthly_obligations: 4000,
      avg_monthly_bank_inflow_6m: 80000,
      bank_inflow_volatility_pct: 5,
      insufficient_funds_bounce_count_6m: 0,
      employer_category: 'govt_psu_listed',
      epfo_employment_vintage_months: 48,
      salary_avg_monthly_credit: 82000,
      salary_stability_pct: 95,
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.outcome, 'reject');
    assert.strictEqual(res.body.reason_codes[0].code, 'VAL_SCHEMA_INVALID');
  });
```

- [ ] **Step 2: Run tests, verify they fail**

Run: `npm test -w packages/api`
Expected: FAIL — `404` instead of `200` (the route doesn't exist yet).

- [ ] **Step 3: Modify `packages/api/src/routes.ts`**

Add these two imports at the top, alongside the existing ones:

```ts
import { buildRawApplicantFromManualInput } from './manualIntake.js';
import type { ManualApplicantInput } from '@creditiq/shared';
```

Add this helper function above `export function createApp`:

```ts
function slugify(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'applicant';
}
```

Add this route inside `createApp`, after the existing `app.get('/api/decisions', ...)` block and before `return app;`:

```ts
  app.post('/api/decisions/manual', (req, res) => {
    const input = req.body as ManualApplicantInput;
    const applicantId = `manual-${slugify(input.applicant_name ?? '')}-${Date.now()}`;
    const raw = buildRawApplicantFromManualInput(input, applicantId);
    const decision = decide(raw);
    saveDecision(db, decision);
    res.json(decision);
  });
```

- [ ] **Step 4: Run tests, verify pass**

Run: `npm test -w packages/api`
Expected: all tests passing, including the 2 new ones.

- [ ] **Step 5: Commit**

```bash
git add packages/api/src/routes.ts packages/api/src/routes.test.ts
git commit -m "feat: POST /api/decisions/manual route"
```

---

### Task 3: Manual intake form (UI)

**Files:**
- Modify: `packages/ui/src/api.ts`
- Create: `packages/ui/src/components/ManualIntakeForm.tsx`

**Interfaces:**
- Consumes: `ManualApplicantInput`, `Product`, `EmployerCategory`, `LoanPurpose` (from `@creditiq/shared`).
- Produces: `submitManualDecision(input: ManualApplicantInput): Promise<Decision>` and `<ManualIntakeForm product onSubmit onBack evaluating />` — both consumed by Task 4's `App.tsx` wiring.

- [ ] **Step 1: Modify `packages/ui/src/api.ts`**

Change the import line at the top from:
```ts
import type { Decision, RawApplicant, Segment } from '@creditiq/shared';
```
to:
```ts
import type { Decision, ManualApplicantInput, RawApplicant, Segment } from '@creditiq/shared';
```

Add this function at the end of the file:

```ts
export async function submitManualDecision(input: ManualApplicantInput): Promise<Decision> {
  const res = await fetch('/api/decisions/manual', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(`Failed to submit application: ${res.status} ${res.statusText}`);
  }
  return res.json();
}
```

- [ ] **Step 2: Write `packages/ui/src/components/ManualIntakeForm.tsx`**

```tsx
import { useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import type { EmployerCategory, LoanPurpose, ManualApplicantInput, Product } from '@creditiq/shared';

const EMPLOYER_OPTIONS: { value: EmployerCategory; label: string }[] = [
  { value: 'govt_psu_listed', label: 'Government / PSU / listed large corporate' },
  { value: 'mid_size', label: 'Mid-size company' },
  { value: 'small_unlisted', label: 'Small / unlisted company' },
  { value: 'unverifiable', label: 'Unverifiable employer' },
];

const PURPOSE_OPTIONS: { value: LoanPurpose; label: string }[] = [
  { value: 'debt_consolidation', label: 'Debt consolidation' },
  { value: 'medical', label: 'Medical' },
  { value: 'education', label: 'Education' },
  { value: 'home_improvement', label: 'Home improvement' },
  { value: 'business_expansion', label: 'Business expansion' },
  { value: 'working_capital', label: 'Working capital' },
  { value: 'other', label: 'Other' },
];

interface FormState {
  applicant_name: string;
  requested_amount: string;
  requested_tenure_months: string;
  loan_purpose: LoanPurpose;
  applicant_age_years: string;
  bureau_score: string;
  no_bureau_hit: boolean;
  num_tradelines: string;
  credit_history_age_months: string;
  live_overdue_amount: string;
  max_dpd_12m: string;
  suit_filed: boolean;
  settlement_last_24m: boolean;
  credit_utilization_pct_current: string;
  credit_utilization_pct_3m_ago: string;
  num_enquiries_30d: string;
  num_distinct_lenders_30d: string;
  existing_monthly_obligations: string;
  avg_monthly_bank_inflow_6m: string;
  bank_inflow_volatility_pct: string;
  insufficient_funds_bounce_count_6m: string;
  employer_category: EmployerCategory;
  epfo_employment_vintage_months: string;
  salary_avg_monthly_credit: string;
  salary_stability_pct: string;
  gst_registration_vintage_months: string;
  gst_late_filings_12m: string;
  declared_annual_turnover: string;
  business_avg_monthly_inflow: string;
  business_volatility_pct: string;
}

const INITIAL_STATE: FormState = {
  applicant_name: '',
  requested_amount: '',
  requested_tenure_months: '',
  loan_purpose: 'other',
  applicant_age_years: '',
  bureau_score: '',
  no_bureau_hit: false,
  num_tradelines: '',
  credit_history_age_months: '',
  live_overdue_amount: '0',
  max_dpd_12m: '0',
  suit_filed: false,
  settlement_last_24m: false,
  credit_utilization_pct_current: '',
  credit_utilization_pct_3m_ago: '',
  num_enquiries_30d: '',
  num_distinct_lenders_30d: '',
  existing_monthly_obligations: '0',
  avg_monthly_bank_inflow_6m: '',
  bank_inflow_volatility_pct: '',
  insufficient_funds_bounce_count_6m: '0',
  employer_category: 'govt_psu_listed',
  epfo_employment_vintage_months: '',
  salary_avg_monthly_credit: '',
  salary_stability_pct: '',
  gst_registration_vintage_months: '',
  gst_late_filings_12m: '',
  declared_annual_turnover: '',
  business_avg_monthly_inflow: '',
  business_volatility_pct: '',
};

const inputStyle: CSSProperties = {
  font: 'inherit',
  padding: '0.4rem 0.5rem',
  borderRadius: 4,
  border: '1px solid #999',
  width: '100%',
  boxSizing: 'border-box',
};
const fieldWrapStyle: CSSProperties = { marginBottom: '0.75rem' };
const labelStyle: CSSProperties = { display: 'block', marginBottom: '0.25rem', opacity: 0.85 };

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={fieldWrapStyle}>
      <label style={labelStyle}>{label}</label>
      {children}
    </div>
  );
}

export function ManualIntakeForm({
  product,
  onSubmit,
  onBack,
  evaluating,
}: {
  product: Product;
  onSubmit: (input: ManualApplicantInput) => void;
  onBack: () => void;
  evaluating: boolean;
}) {
  const [form, setForm] = useState<FormState>(INITIAL_STATE);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const input: ManualApplicantInput = {
      requested_product: product,
      applicant_name: form.applicant_name || undefined,
      requested_amount: Number(form.requested_amount),
      requested_tenure_months: Number(form.requested_tenure_months),
      loan_purpose: form.loan_purpose,
      applicant_age_years: Number(form.applicant_age_years),
      bureau_score: form.no_bureau_hit ? null : Number(form.bureau_score),
      num_tradelines: Number(form.num_tradelines),
      credit_history_age_months: Number(form.credit_history_age_months),
      live_overdue_amount: Number(form.live_overdue_amount),
      max_dpd_12m: Number(form.max_dpd_12m),
      suit_filed: form.suit_filed,
      settlement_last_24m: form.settlement_last_24m,
      credit_utilization_pct_current: Number(form.credit_utilization_pct_current),
      credit_utilization_pct_3m_ago: Number(form.credit_utilization_pct_3m_ago),
      num_enquiries_30d: Number(form.num_enquiries_30d),
      num_distinct_lenders_30d: Number(form.num_distinct_lenders_30d),
      existing_monthly_obligations: Number(form.existing_monthly_obligations),
      avg_monthly_bank_inflow_6m: Number(form.avg_monthly_bank_inflow_6m),
      bank_inflow_volatility_pct: Number(form.bank_inflow_volatility_pct),
      insufficient_funds_bounce_count_6m: Number(form.insufficient_funds_bounce_count_6m),
    };
    if (product === 'personal_loan') {
      input.employer_category = form.employer_category;
      input.epfo_employment_vintage_months = Number(form.epfo_employment_vintage_months);
      input.salary_avg_monthly_credit = Number(form.salary_avg_monthly_credit);
      input.salary_stability_pct = Number(form.salary_stability_pct);
    } else {
      input.gst_registration_vintage_months = Number(form.gst_registration_vintage_months);
      input.gst_late_filings_12m = Number(form.gst_late_filings_12m);
      input.declared_annual_turnover = Number(form.declared_annual_turnover);
      input.business_avg_monthly_inflow = Number(form.business_avg_monthly_inflow);
      input.business_volatility_pct = Number(form.business_volatility_pct);
    }
    onSubmit(input);
  }

  return (
    <section>
      <button onClick={onBack} style={{ font: 'inherit', cursor: 'pointer', marginBottom: '0.75rem' }}>
        ← Change loan type
      </button>

      <h2>Step 2 — Enter applicant details</h2>

      <form onSubmit={handleSubmit}>
        <h3>Loan request</h3>
        <Field label="Amount requested (₹)">
          <input
            style={inputStyle}
            type="number"
            min={1}
            required
            value={form.requested_amount}
            onChange={(e) => set('requested_amount', e.target.value)}
          />
        </Field>
        <Field label="Tenure requested (months)">
          <input
            style={inputStyle}
            type="number"
            min={1}
            required
            value={form.requested_tenure_months}
            onChange={(e) => set('requested_tenure_months', e.target.value)}
          />
        </Field>
        <Field label="Purpose">
          <select style={inputStyle} value={form.loan_purpose} onChange={(e) => set('loan_purpose', e.target.value as LoanPurpose)}>
            {PURPOSE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Applicant age (years)">
          <input
            style={inputStyle}
            type="number"
            min={18}
            max={100}
            required
            value={form.applicant_age_years}
            onChange={(e) => set('applicant_age_years', e.target.value)}
          />
        </Field>
        <Field label="Applicant name (optional, for display only)">
          <input style={inputStyle} type="text" value={form.applicant_name} onChange={(e) => set('applicant_name', e.target.value)} />
        </Field>

        <h3>Credit bureau</h3>
        <Field label="Bureau score (300–900)">
          <input
            style={inputStyle}
            type="number"
            min={300}
            max={900}
            required={!form.no_bureau_hit}
            disabled={form.no_bureau_hit}
            value={form.bureau_score}
            onChange={(e) => set('bureau_score', e.target.value)}
          />
          <label style={{ ...labelStyle, marginTop: '0.25rem' }}>
            <input type="checkbox" checked={form.no_bureau_hit} onChange={(e) => set('no_bureau_hit', e.target.checked)} /> No bureau
            hit
          </label>
        </Field>
        <Field label="Active tradelines">
          <input
            style={inputStyle}
            type="number"
            min={0}
            required
            value={form.num_tradelines}
            onChange={(e) => set('num_tradelines', e.target.value)}
          />
        </Field>
        <Field label="Credit history age (months)">
          <input
            style={inputStyle}
            type="number"
            min={0}
            required
            value={form.credit_history_age_months}
            onChange={(e) => set('credit_history_age_months', e.target.value)}
          />
        </Field>
        <Field label="Live overdue amount (₹)">
          <input
            style={inputStyle}
            type="number"
            min={0}
            required
            value={form.live_overdue_amount}
            onChange={(e) => set('live_overdue_amount', e.target.value)}
          />
        </Field>
        <Field label="Worst delay in last 12 months (days past due)">
          <input
            style={inputStyle}
            type="number"
            min={0}
            required
            value={form.max_dpd_12m}
            onChange={(e) => set('max_dpd_12m', e.target.value)}
          />
        </Field>
        <Field label="Suit filed">
          <input type="checkbox" checked={form.suit_filed} onChange={(e) => set('suit_filed', e.target.checked)} />
        </Field>
        <Field label="Settlement in last 24 months">
          <input type="checkbox" checked={form.settlement_last_24m} onChange={(e) => set('settlement_last_24m', e.target.checked)} />
        </Field>
        <Field label="Credit utilisation now (%)">
          <input
            style={inputStyle}
            type="number"
            min={0}
            max={100}
            required
            value={form.credit_utilization_pct_current}
            onChange={(e) => set('credit_utilization_pct_current', e.target.value)}
          />
        </Field>
        <Field label="Credit utilisation 3 months ago (%)">
          <input
            style={inputStyle}
            type="number"
            min={0}
            max={100}
            required
            value={form.credit_utilization_pct_3m_ago}
            onChange={(e) => set('credit_utilization_pct_3m_ago', e.target.value)}
          />
        </Field>
        <Field label="Enquiries in last 30 days">
          <input
            style={inputStyle}
            type="number"
            min={0}
            required
            value={form.num_enquiries_30d}
            onChange={(e) => set('num_enquiries_30d', e.target.value)}
          />
        </Field>
        <Field label="Distinct lenders enquired (last 30 days)">
          <input
            style={inputStyle}
            type="number"
            min={0}
            required
            value={form.num_distinct_lenders_30d}
            onChange={(e) => set('num_distinct_lenders_30d', e.target.value)}
          />
        </Field>
        <Field label="Existing monthly EMIs (₹)">
          <input
            style={inputStyle}
            type="number"
            min={0}
            required
            value={form.existing_monthly_obligations}
            onChange={(e) => set('existing_monthly_obligations', e.target.value)}
          />
        </Field>

        <h3>Banking</h3>
        <Field label="Average monthly inflow, last 6 months (₹)">
          <input
            style={inputStyle}
            type="number"
            min={0}
            required
            value={form.avg_monthly_bank_inflow_6m}
            onChange={(e) => set('avg_monthly_bank_inflow_6m', e.target.value)}
          />
        </Field>
        <Field label="Inflow volatility (%)">
          <input
            style={inputStyle}
            type="number"
            min={0}
            required
            value={form.bank_inflow_volatility_pct}
            onChange={(e) => set('bank_inflow_volatility_pct', e.target.value)}
          />
        </Field>
        <Field label="Insufficient-funds bounces, last 6 months">
          <input
            style={inputStyle}
            type="number"
            min={0}
            required
            value={form.insufficient_funds_bounce_count_6m}
            onChange={(e) => set('insufficient_funds_bounce_count_6m', e.target.value)}
          />
        </Field>

        {product === 'personal_loan' ? (
          <>
            <h3>Employment</h3>
            <Field label="Employer category">
              <select
                style={inputStyle}
                value={form.employer_category}
                onChange={(e) => set('employer_category', e.target.value as EmployerCategory)}
              >
                {EMPLOYER_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Employment vintage (months, EPFO-verified)">
              <input
                style={inputStyle}
                type="number"
                min={0}
                required
                value={form.epfo_employment_vintage_months}
                onChange={(e) => set('epfo_employment_vintage_months', e.target.value)}
              />
            </Field>
            <Field label="Average monthly salary credit (₹)">
              <input
                style={inputStyle}
                type="number"
                min={0}
                required
                value={form.salary_avg_monthly_credit}
                onChange={(e) => set('salary_avg_monthly_credit', e.target.value)}
              />
            </Field>
            <Field label="Salary regularity (%)">
              <input
                style={inputStyle}
                type="number"
                min={0}
                max={100}
                required
                value={form.salary_stability_pct}
                onChange={(e) => set('salary_stability_pct', e.target.value)}
              />
            </Field>
          </>
        ) : (
          <>
            <h3>Business</h3>
            <Field label="GST registration vintage (months)">
              <input
                style={inputStyle}
                type="number"
                min={0}
                required
                value={form.gst_registration_vintage_months}
                onChange={(e) => set('gst_registration_vintage_months', e.target.value)}
              />
            </Field>
            <Field label="Late GST filings in last 12 months (of 12)">
              <input
                style={inputStyle}
                type="number"
                min={0}
                max={12}
                required
                value={form.gst_late_filings_12m}
                onChange={(e) => set('gst_late_filings_12m', e.target.value)}
              />
            </Field>
            <Field label="Declared annual turnover (₹)">
              <input
                style={inputStyle}
                type="number"
                min={0}
                required
                value={form.declared_annual_turnover}
                onChange={(e) => set('declared_annual_turnover', e.target.value)}
              />
            </Field>
            <Field label="Average monthly business inflow (₹)">
              <input
                style={inputStyle}
                type="number"
                min={0}
                required
                value={form.business_avg_monthly_inflow}
                onChange={(e) => set('business_avg_monthly_inflow', e.target.value)}
              />
            </Field>
            <Field label="Business inflow volatility (%)">
              <input
                style={inputStyle}
                type="number"
                min={0}
                required
                value={form.business_volatility_pct}
                onChange={(e) => set('business_volatility_pct', e.target.value)}
              />
            </Field>
          </>
        )}

        <button
          type="submit"
          disabled={evaluating}
          style={{
            font: 'inherit',
            fontWeight: 600,
            padding: '0.6rem 1.4rem',
            cursor: evaluating ? 'default' : 'pointer',
            borderRadius: 6,
            marginTop: '1rem',
          }}
        >
          {evaluating ? 'Evaluating…' : 'Evaluate application'}
        </button>
      </form>
    </section>
  );
}
```

- [ ] **Step 3: Verify it compiles**

Run: `npm run typecheck`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add packages/ui/src/api.ts packages/ui/src/components/ManualIntakeForm.tsx
git commit -m "feat(ui): manual intake form and API client"
```

---

### Task 4: Wire the new flow into App.tsx, verify both paths end to end

**Files:**
- Create: `packages/ui/src/components/IntakeModeStep.tsx`
- Modify: `packages/ui/src/App.tsx`

**Interfaces:**
- Consumes: `ManualIntakeForm`, `submitManualDecision` (Task 3); `LoanTypeStep`, `BorrowerIntake`, `DecisionPanel`, `ReasonCodesList`, `WaterfallTrace`, `fetchPersonas`, `submitDecision` (all pre-existing, unchanged).
- Produces: the complete wired app — nothing downstream of this task.

- [ ] **Step 1: Write `packages/ui/src/components/IntakeModeStep.tsx`**

```tsx
export function IntakeModeStep({
  onChoose,
  onBack,
}: {
  onChoose: (mode: 'sample' | 'manual') => void;
  onBack: () => void;
}) {
  return (
    <section>
      <button onClick={onBack} style={{ font: 'inherit', cursor: 'pointer', marginBottom: '0.75rem' }}>
        ← Change loan type
      </button>

      <h2>How would you like to provide applicant details?</h2>

      <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
        <button
          onClick={() => onChoose('sample')}
          style={{
            flex: '1 1 260px',
            textAlign: 'left',
            padding: '1rem',
            cursor: 'pointer',
            border: '1px solid #999',
            borderRadius: 6,
            background: 'transparent',
            font: 'inherit',
          }}
        >
          <strong style={{ fontSize: '1.1em' }}>Choose a sample borrower</strong>
          <div style={{ opacity: 0.75, marginTop: '0.35rem' }}>Pick from a set of prepared applicants</div>
        </button>
        <button
          onClick={() => onChoose('manual')}
          style={{
            flex: '1 1 260px',
            textAlign: 'left',
            padding: '1rem',
            cursor: 'pointer',
            border: '1px solid #999',
            borderRadius: 6,
            background: 'transparent',
            font: 'inherit',
          }}
        >
          <strong style={{ fontSize: '1.1em' }}>Enter applicant details manually</strong>
          <div style={{ opacity: 0.75, marginTop: '0.35rem' }}>Type in a real applicant's information</div>
        </button>
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Rewrite `packages/ui/src/App.tsx`**

```tsx
import { useEffect, useState } from 'react';
import type { Decision, ManualApplicantInput } from '@creditiq/shared';
import { LoanTypeStep, type LoanProduct } from './components/LoanTypeStep.js';
import { IntakeModeStep } from './components/IntakeModeStep.js';
import { BorrowerIntake } from './components/BorrowerIntake.js';
import { ManualIntakeForm } from './components/ManualIntakeForm.js';
import { DecisionPanel } from './components/DecisionPanel.js';
import { ReasonCodesList } from './components/ReasonCodesList.js';
import { WaterfallTrace } from './components/WaterfallTrace.js';
import { fetchPersonas, submitDecision, submitManualDecision, type PersonaSummary } from './api.js';

type Step = 'loan-type' | 'mode' | 'intake' | 'manual-intake' | 'decision';
type Mode = 'sample' | 'manual' | null;

export default function App() {
  const [step, setStep] = useState<Step>('loan-type');
  const [product, setProduct] = useState<LoanProduct | null>(null);
  const [mode, setMode] = useState<Mode>(null);
  const [personas, setPersonas] = useState<PersonaSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!product || mode !== 'sample') return;
    fetchPersonas({ product, featuredOnly: true })
      .then((list) => {
        setPersonas(list);
        setSelectedId(list.length === 1 ? list[0].id : null);
      })
      .catch((err) =>
        setError(
          err instanceof Error
            ? `${err.message} — is the API server running on http://localhost:3001?`
            : 'Could not load applicants.',
        ),
      );
  }, [product, mode]);

  function handleLoanType(p: LoanProduct) {
    setError(null);
    setDecision(null);
    setProduct(p);
    setStep('mode');
  }

  function handleModeChoice(m: 'sample' | 'manual') {
    setError(null);
    setMode(m);
    setStep(m === 'sample' ? 'intake' : 'manual-intake');
  }

  async function handleEvaluate() {
    if (!selectedId) return;
    setEvaluating(true);
    setError(null);
    try {
      const result = await submitDecision(selectedId);
      setDecision(result);
      setStep('decision');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to evaluate application.');
    } finally {
      setEvaluating(false);
    }
  }

  async function handleManualEvaluate(input: ManualApplicantInput) {
    setEvaluating(true);
    setError(null);
    try {
      const result = await submitManualDecision(input);
      setDecision(result);
      setStep('decision');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to evaluate application.');
    } finally {
      setEvaluating(false);
    }
  }

  function restart() {
    setStep('loan-type');
    setProduct(null);
    setMode(null);
    setPersonas([]);
    setSelectedId(null);
    setDecision(null);
    setError(null);
  }

  return (
    <main style={{ maxWidth: 900, margin: '0 auto', padding: '1.5rem' }}>
      <h1>CreditIQ — Underwriter</h1>

      {error && <p style={{ color: 'crimson' }}>{error}</p>}

      {step === 'loan-type' && <LoanTypeStep onSelect={handleLoanType} />}

      {step === 'mode' && <IntakeModeStep onChoose={handleModeChoice} onBack={restart} />}

      {step === 'intake' && (
        <BorrowerIntake
          personas={personas}
          selectedId={selectedId}
          onSelectBorrower={setSelectedId}
          onEvaluate={handleEvaluate}
          onBack={restart}
          evaluating={evaluating}
        />
      )}

      {step === 'manual-intake' && product && (
        <ManualIntakeForm product={product} onSubmit={handleManualEvaluate} onBack={restart} evaluating={evaluating} />
      )}

      {step === 'decision' && decision && (
        <>
          <button
            onClick={() => setStep(mode === 'sample' ? 'intake' : 'manual-intake')}
            style={{ font: 'inherit', cursor: 'pointer', marginBottom: '0.75rem' }}
          >
            ← Back to applicant details
          </button>
          <h2>Step 3 — Decision</h2>
          <DecisionPanel decision={decision} />
          <ReasonCodesList decision={decision} />
          <WaterfallTrace decision={decision} />
          <p style={{ marginTop: '1.5rem' }}>
            <button onClick={restart} style={{ font: 'inherit', cursor: 'pointer' }}>
              Start a new application
            </button>
          </p>
        </>
      )}
    </main>
  );
}
```

Note this preserves `BorrowerIntake`'s `onBack={restart}` exactly as it already was — the sample-borrower path's "back" behavior and its "← Change loan type" label are both completely unchanged. The new `mode` screen sits between loan-type and the two intake paths, but both intake paths' "back" buttons return directly to loan-type (skipping the mode screen), matching the existing pattern rather than inventing a new one.

- [ ] **Step 3: Verify it compiles**

Run: `npm run typecheck`
Expected: no errors.

- [ ] **Step 4: Manual end-to-end verification — BOTH paths, in a browser**

Start both dev servers (`npm run dev -w packages/api` and `npm run dev -w packages/ui`), open `http://localhost:5173`, and check:

1. **Sample path is unchanged:** Loan type → "Choose a sample borrower" → pick a borrower → Evaluate → decision screen shows correctly, exactly as before this plan. Specifically re-verify Demo Case 2 (MSME, poor GST filing) still approves at a reduced amount.
2. **Manual path works:** Loan type (try Personal Loan) → "Enter applicant details manually" → fill in all fields with a clean applicant profile (e.g. bureau score 780, no overdue, employer category "Government / PSU / listed large corporate", employment vintage 48 months, salary ₹82,000/95% regularity, utilization 25%/28%, requested ₹5,00,000 over 36 months) → Evaluate application → confirm a real `APPROVE` decision renders with grade, offer amount, reason codes, and a working waterfall trace toggle.
3. **Manual path, business loan:** repeat with Business Loan selected — confirm the form shows Business fields (GST, turnover) instead of Employment fields, and submitting produces a decision.
4. **Manual path validation:** submit the form with the browser's own required-field validation bypassed is not something to test (HTML `required` already prevents this in normal use) — instead, confirm that picking "No bureau hit" disables and clears the bureau score requirement, and the form still submits successfully.
5. **Navigation:** confirm "← Change loan type" from the mode-choice screen, from the sample-borrower screen, and from the manual form all return to Step 1 correctly, and "Start a new application" from the decision screen resets all the way back to Step 1 with no stale state (try it after a manual submission specifically, since `mode`/manual form state must not leak into a subsequent sample-borrower run).

- [ ] **Step 5: Commit**

```bash
git add packages/ui/src/components/IntakeModeStep.tsx packages/ui/src/App.tsx
git commit -m "feat(ui): wire manual intake path into the app flow"
```

---

## Self-Review

**Spec coverage:** §2 architecture (new route + new components, existing route/components untouched) → Tasks 1–4. §3 flow (new mode-choice step) → Task 4. §4 form fields (23 curated inputs + excluded-field defaults) → Tasks 1 and 3. §5 error handling (HTML constraints + reuse of `VAL_SCHEMA_INVALID`) → Task 3 (constraints) and Task 2 (server passthrough, tested). §6 testing (valid + invalid payload tests on the new route) → Task 2. §7 out of scope items are not implemented anywhere in this plan, confirming they were correctly excluded.

**Placeholder scan:** no TBD/TODO. Task 4 Step 4's manual-verification steps are concrete, numbered, and named exact values to enter, not "test the UI."

**Type consistency:** `ManualApplicantInput` (Task 1) is used identically in Task 2's route, Task 3's `submitManualDecision`/`ManualIntakeForm`, and Task 4's `handleManualEvaluate` — same field names throughout. `buildRawApplicantFromManualInput(input, applicantId)` signature matches between its Task 1 definition and Task 2's call site.

---

**Plan complete and saved to `docs/superpowers/plans/2026-08-12-manual-intake.md`. Two execution options:**

**1. Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review its diff and test results before starting the next one
**2. Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints

**Which approach?**
