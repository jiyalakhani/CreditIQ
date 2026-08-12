// Uses node:test instead of Vitest: Vite/Vitest cannot resolve the node:sqlite builtin
// as of this project's Vite version (pre-bundling strips the 'node:' protocol).
import { strict as assert } from 'assert';
import { describe, it, beforeEach } from 'node:test';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from './routes.js';
import { openDb } from './db.js';

describe('routes', () => {
  let app: Express;

  beforeEach(() => {
    app = createApp(openDb(':memory:'));
  });

  it('GET /api/personas lists all 16 fixtures', async () => {
    const res = await request(app).get('/api/personas');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.length, 16);
    assert.ok(Object.hasOwn(res.body[0], 'id'));
    assert.ok(Object.hasOwn(res.body[0], 'label'));
  });

  it('POST /api/decisions runs a persona through the engine and persists it', async () => {
    const res = await request(app).post('/api/decisions').send({ applicant_id: 'demo-1-salaried-clean' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.outcome, 'approve');

    const fetched = await request(app).get(`/api/decisions/${res.body.applicant_id}`);
    assert.strictEqual(fetched.status, 200);
    assert.strictEqual(fetched.body.applicant_id, res.body.applicant_id);
  });

  it('POST /api/decisions with an unknown applicant_id returns 404', async () => {
    const res = await request(app).post('/api/decisions').send({ applicant_id: 'no-such-persona' });
    assert.strictEqual(res.status, 404);
  });

  it('GET /api/decisions/:id returns 404 for an unknown id', async () => {
    const res = await request(app).get('/api/decisions/does-not-exist');
    assert.strictEqual(res.status, 404);
  });

  it('GET /api/decisions lists recent decisions', async () => {
    await request(app).post('/api/decisions').send({ applicant_id: 'demo-1-salaried-clean' });
    const res = await request(app).get('/api/decisions');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.length, 1);
  });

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

  it('POST /api/decisions/manual with a non-string applicant_name (e.g., number) does not crash with 500, returns valid decision', async () => {
    const res = await request(app).post('/api/decisions/manual').send({
      requested_product: 'personal_loan',
      applicant_name: 42, // number instead of string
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
    assert.ok(res.body.outcome === 'approve' || res.body.outcome === 'reject');
    assert.ok(Array.isArray(res.body.reason_codes));
    assert.ok(res.body.applicant_id.startsWith('manual-applicant-'));
  });
});
