import { Router } from 'express';
import { parse } from '../../lib/validation.js';
import { optionalAuth } from '../../middleware/optional-auth.js';
import { requireAuth } from '../../middleware/require-auth.js';
import { requireVerified } from '../../middleware/require-verified.js';
import { limits } from '../../middleware/rate-limit.js';
import { createSightingSchema, listQuerySchema, nearbyQuerySchema } from './sightings.schemas.js';
import {
  createSighting,
  deleteSighting,
  getNearbySightings,
  getSighting,
  listSightings,
} from './sightings.service.js';

export const sightingsRouter = Router();

sightingsRouter.get('/', optionalAuth, async (req, res) => {
  const query = parse(listQuerySchema, req.query);

  res.json(await listSightings({ ...query, viewerId: req.userId }));
});

// registered before /:id so "nearby" isn't treated as an id
sightingsRouter.get('/nearby', optionalAuth, async (req, res) => {
  const query = parse(nearbyQuerySchema, req.query);

  res.json(await getNearbySightings({ ...query, viewerId: req.userId }));
});

sightingsRouter.get('/:id', optionalAuth, async (req, res) => {
  res.json({ sighting: await getSighting(String(req.params.id), req.userId) });
});

sightingsRouter.post('/', requireAuth, requireVerified, limits.sighting, async (req, res) => {
  const input = parse(createSightingSchema, req.body);

  res.status(201).json({ sighting: await createSighting(req.userId!, input) });
});

sightingsRouter.delete('/:id', requireAuth, async (req, res) => {
  await deleteSighting(String(req.params.id), req.userId!);

  res.status(204).end();
});
