import { Router } from 'express';
import { parse } from '../../lib/validation.js';
import { optionalAuth } from '../../middleware/optional-auth.js';
import { mapQuerySchema } from './sightings.schemas.js';
import { getMapView } from './sightings.service.js';

export const mapRouter = Router();

// clusters and single sightings for the part of the map that is on screen
mapRouter.get('/', optionalAuth, async (req, res) => {
  const query = parse(mapQuerySchema, req.query);

  res.json(await getMapView({ ...query, viewerId: req.userId }));
});
