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
            step="any"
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
            step="any"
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
            step="any"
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
                step="any"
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
                step="any"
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
