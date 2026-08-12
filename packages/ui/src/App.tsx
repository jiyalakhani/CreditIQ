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
