import type { Decision, ManualApplicantInput, RawApplicant, Segment } from '@creditiq/shared';

export interface PersonaSummary {
  id: string;
  label: string;
  segment: Segment;
  displayName?: string;
  occupation?: string;
  featured: boolean;
  intake: RawApplicant;
}

export async function fetchPersonas(params: { product?: string; featuredOnly?: boolean } = {}): Promise<PersonaSummary[]> {
  const query = new URLSearchParams();
  if (params.product) query.set('product', params.product);
  if (params.featuredOnly) query.set('featured', 'true');
  const suffix = query.toString() ? `?${query}` : '';

  const res = await fetch(`/api/personas${suffix}`);
  if (!res.ok) {
    throw new Error(`Failed to load applicants: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

export async function submitDecision(applicantId: string): Promise<Decision> {
  const res = await fetch('/api/decisions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ applicant_id: applicantId }),
  });
  if (!res.ok) {
    throw new Error(`Failed to submit decision: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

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
