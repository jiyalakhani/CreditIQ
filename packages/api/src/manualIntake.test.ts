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
