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
