import type { RawApplicant } from '@creditiq/shared';
import type { PersonaSummary } from '../api.js';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const months = (m: number) => (m >= 12 ? `${Math.floor(m / 12)}y ${m % 12}m` : `${m} months`);

const EMPLOYER_LABELS: Record<string, string> = {
  govt_psu_listed: 'Government / PSU / listed large corporate',
  mid_size: 'Mid-size company',
  small_unlisted: 'Small / unlisted company',
  unverifiable: 'Unverifiable employer',
};

const PURPOSE_LABELS: Record<string, string> = {
  debt_consolidation: 'Debt consolidation',
  medical: 'Medical',
  education: 'Education',
  home_improvement: 'Home improvement',
  business_expansion: 'Business expansion',
  working_capital: 'Working capital',
  other: 'Other',
};

interface Field {
  label: string;
  value: string;
}

function buildSections(a: RawApplicant): { title: string; note: string; fields: Field[] }[] {
  const sections: { title: string; note: string; fields: Field[] }[] = [
    {
      title: 'Loan request',
      note: 'What the applicant is asking for',
      fields: [
        { label: 'Amount requested', value: inr(a.requested_amount) },
        { label: 'Tenure requested', value: months(a.requested_tenure_months) },
        { label: 'Purpose', value: PURPOSE_LABELS[a.loan_purpose] ?? a.loan_purpose },
        { label: 'Applicant age', value: `${a.applicant_age_years} years` },
      ],
    },
    {
      title: 'Credit bureau',
      note: 'Pulled from the bureau record',
      fields: [
        { label: 'Bureau score', value: a.bureau_score === null ? 'No bureau hit' : String(a.bureau_score) },
        { label: 'Active tradelines', value: String(a.num_tradelines) },
        { label: 'Credit history age', value: months(a.credit_history_age_months) },
        { label: 'Live overdue amount', value: inr(a.live_overdue_amount) },
        { label: 'Worst delay (last 12m)', value: a.max_dpd_12m === 0 ? 'None' : `${a.max_dpd_12m} days past due` },
        { label: 'Suit filed', value: a.suit_filed ? 'Yes' : 'No' },
        { label: 'Settlement (last 24m)', value: a.settlement_last_24m ? 'Yes' : 'No' },
        { label: 'Credit utilisation', value: `${a.credit_utilization_pct_current}% (was ${a.credit_utilization_pct_3m_ago}% 3m ago)` },
        { label: 'Enquiries (last 30d)', value: `${a.num_enquiries_30d} across ${a.num_distinct_lenders_30d} lender(s)` },
        { label: 'Existing monthly EMIs', value: inr(a.existing_monthly_obligations) },
      ],
    },
    {
      title: 'Banking',
      note: 'From bank statement analysis',
      fields: [
        { label: 'Avg monthly inflow (6m)', value: inr(a.avg_monthly_bank_inflow_6m) },
        { label: 'Inflow volatility', value: `${a.bank_inflow_volatility_pct}%` },
        { label: 'Insufficient-funds bounces (6m)', value: String(a.insufficient_funds_bounce_count_6m) },
      ],
    },
  ];

  if (a.segment === 'A') {
    sections.push({
      title: 'Employment',
      note: 'Verified against EPFO contribution history',
      fields: [
        { label: 'Employer category', value: a.employer_category ? EMPLOYER_LABELS[a.employer_category] : '—' },
        { label: 'Employment vintage', value: a.epfo_employment_vintage_months === null ? '—' : months(a.epfo_employment_vintage_months) },
        { label: 'Avg monthly salary credit', value: a.salary_inflow_profile ? inr(a.salary_inflow_profile.avg_monthly_credit) : '—' },
        { label: 'Salary regularity', value: a.salary_inflow_profile ? `${a.salary_inflow_profile.stability_pct}%` : '—' },
      ],
    });
  } else {
    sections.push({
      title: 'Business',
      note: 'From GST records and business banking',
      fields: [
        { label: 'GST registration vintage', value: a.gst_registration_vintage_months === null ? '—' : months(a.gst_registration_vintage_months) },
        {
          label: 'GST filing record (12m)',
          value: a.gst_filing_profile
            ? `${a.gst_filing_profile.late_filings_12m} late of ${a.gst_filing_profile.total_filings_12m} filings`
            : '—',
        },
        { label: 'Declared annual turnover', value: a.declared_annual_turnover === null ? '—' : inr(a.declared_annual_turnover) },
        { label: 'Avg monthly business inflow', value: a.business_inflow_profile ? inr(a.business_inflow_profile.avg_monthly_inflow) : '—' },
        { label: 'Business inflow volatility', value: a.business_inflow_profile ? `${a.business_inflow_profile.volatility_pct}%` : '—' },
      ],
    });
  }

  return sections;
}

export function BorrowerIntake({
  personas,
  selectedId,
  onSelectBorrower,
  onEvaluate,
  onBack,
  evaluating,
}: {
  personas: PersonaSummary[];
  selectedId: string | null;
  onSelectBorrower: (id: string) => void;
  onEvaluate: () => void;
  onBack: () => void;
  evaluating: boolean;
}) {
  const selected = personas.find((p) => p.id === selectedId) ?? null;

  return (
    <section>
      <button onClick={onBack} style={{ font: 'inherit', cursor: 'pointer', marginBottom: '0.75rem' }}>
        ← Change loan type
      </button>

      <h2>Step 2 — Applicant details</h2>

      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
        {personas.map((p) => (
          <button
            key={p.id}
            onClick={() => onSelectBorrower(p.id)}
            style={{
              flex: '1 1 220px',
              textAlign: 'left',
              padding: '0.75rem',
              cursor: 'pointer',
              border: p.id === selectedId ? '2px solid #2563eb' : '1px solid #999',
              borderRadius: 6,
              background: 'transparent',
              font: 'inherit',
            }}
          >
            <strong>{p.displayName ?? p.label}</strong>
            {p.occupation && <div style={{ opacity: 0.75, marginTop: '0.25rem' }}>{p.occupation}</div>}
          </button>
        ))}
      </div>

      {personas.length === 0 && <p>No applicants on file for this loan type.</p>}

      {selected && (
        <>
          <p style={{ opacity: 0.75 }}>
            Information collected from <strong>{selected.displayName ?? selected.label}</strong> and verified sources.
            These are the parameters the engine evaluates.
          </p>

          {buildSections(selected.intake).map((section) => (
            <div key={section.title} style={{ marginBottom: '1.25rem' }}>
              <h3 style={{ marginBottom: '0.15rem' }}>{section.title}</h3>
              <div style={{ opacity: 0.65, fontSize: '0.9em', marginBottom: '0.5rem' }}>{section.note}</div>
              <table style={{ borderCollapse: 'collapse', width: '100%', maxWidth: 640 }}>
                <tbody>
                  {section.fields.map((f) => (
                    <tr key={f.label}>
                      <td style={{ padding: '0.3rem 0.75rem 0.3rem 0', opacity: 0.8, whiteSpace: 'nowrap' }}>{f.label}</td>
                      <td style={{ padding: '0.3rem 0', fontWeight: 600 }}>{f.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

          <button
            onClick={onEvaluate}
            disabled={evaluating}
            style={{
              font: 'inherit',
              fontWeight: 600,
              padding: '0.6rem 1.4rem',
              cursor: evaluating ? 'default' : 'pointer',
              borderRadius: 6,
            }}
          >
            {evaluating ? 'Evaluating…' : 'Evaluate application'}
          </button>
        </>
      )}
    </section>
  );
}
