export type LoanProduct = 'personal_loan' | 'business_loan';

const PRODUCTS: { id: LoanProduct; name: string; segment: string; range: string; tenure: string }[] = [
  {
    id: 'personal_loan',
    name: 'Personal Loan',
    segment: 'Segment A — Salaried, formal employment',
    range: '₹50,000 – ₹15,00,000',
    tenure: 'up to 60 months',
  },
  {
    id: 'business_loan',
    name: 'Business Loan',
    segment: 'Segment D — MSME, GST registered',
    range: '₹1,00,000 – ₹30,00,000',
    tenure: 'up to 48 months',
  },
];

export function LoanTypeStep({ onSelect }: { onSelect: (product: LoanProduct) => void }) {
  return (
    <section>
      <h2>Step 1 — What kind of loan is the applicant seeking?</h2>
      <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
        {PRODUCTS.map((p) => (
          <button
            key={p.id}
            onClick={() => onSelect(p.id)}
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
            <strong style={{ fontSize: '1.1em' }}>{p.name}</strong>
            <div style={{ opacity: 0.75, marginTop: '0.35rem' }}>{p.segment}</div>
            <div style={{ opacity: 0.75, marginTop: '0.35rem' }}>
              {p.range} · {p.tenure}
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
