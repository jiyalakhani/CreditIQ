import express, { type Express } from 'express';
import { decide } from '@creditiq/engine';
import { PERSONAS } from '@creditiq/engine/src/fixtures/personas.js';
import type { Db } from './db.js';
import { saveDecision, getDecision, listDecisions } from './repository.js';
import { buildRawApplicantFromManualInput } from './manualIntake.js';
import type { ManualApplicantInput } from '@creditiq/shared';

function slugify(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'applicant';
}

export function createApp(db: Db): Express {
  const app = express();
  app.use(express.json());

  app.get('/api/personas', (req, res) => {
    const { product, featured } = req.query as { product?: string; featured?: string };
    const matches = PERSONAS.filter((p) => {
      if (featured === 'true' && !p.featured) return false;
      if (product && p.raw.requested_product !== product) return false;
      return true;
    });
    res.json(
      matches.map((p) => ({
        id: p.id,
        label: p.label,
        segment: p.segment,
        displayName: p.displayName,
        occupation: p.occupation,
        featured: p.featured ?? false,
        intake: p.raw,
      })),
    );
  });

  app.post('/api/decisions', (req, res) => {
    const { applicant_id } = req.body as { applicant_id?: string };
    const persona = PERSONAS.find((p) => p.id === applicant_id);
    if (!persona) {
      res.status(404).json({ error: 'Unknown applicant_id' });
      return;
    }
    const decision = decide(persona.raw);
    saveDecision(db, decision);
    res.json(decision);
  });

  app.get('/api/decisions/:id', (req, res) => {
    const decision = getDecision(db, req.params.id);
    if (!decision) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    res.json(decision);
  });

  app.get('/api/decisions', (req, res) => {
    const limit = Number(req.query.limit) || 20;
    res.json(listDecisions(db, limit));
  });

  app.post('/api/decisions/manual', (req, res) => {
    const input = req.body as ManualApplicantInput;
    const applicantId = `manual-${slugify(typeof input.applicant_name === 'string' ? input.applicant_name : '')}-${Date.now()}`;
    const raw = buildRawApplicantFromManualInput(input, applicantId);
    const decision = decide(raw);
    saveDecision(db, decision);
    res.json(decision);
  });

  return app;
}
