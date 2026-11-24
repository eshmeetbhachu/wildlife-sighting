import { Router } from 'express';
import { parse } from '../../lib/validation.js';
import { optionalAuth } from '../../middleware/optional-auth.js';
import { requireAuth } from '../../middleware/require-auth.js';
import { createSightingSchema, listQuerySchema } from './sightings.schemas.js';
import { createSighting, deleteSighting, getSighting, listSightings } from './sightings.service.js';

export const sightingsRouter = Router();

sightingsRouter.get('/', optionalAuth, async (req, res) => {
  const { cursor, limit } = parse(listQuerySchema, req.query);

  res.json(await listSightings({ cursor, limit, viewerId: req.userId }));
});

sightingsRouter.get('/:id', optionalAuth, async (req, res) => {
  res.json({ sighting: await getSighting(String(req.params.id), req.userId) });
});

sightingsRouter.post('/', requireAuth, async (req, res) => {
  const input = parse(createSightingSchema, req.body);

  res.status(201).json({ sighting: await createSighting(req.userId!, input) });
});

sightingsRouter.delete('/:id', requireAuth, async (req, res) => {
  await deleteSighting(String(req.params.id), req.userId!);

  res.status(204).end();
});
