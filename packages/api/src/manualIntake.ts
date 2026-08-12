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
