import { Router } from 'express';
import { optionalAuth } from '../../middleware/optional-auth.js';
import { getChallenge, listChallenges } from './challenges.service.js';

export const challengesRouter = Router();

challengesRouter.get('/', async (_req, res) => {
  res.json({ challenges: await listChallenges() });
});

challengesRouter.get('/:slug', optionalAuth, async (req, res) => {
  res.json(await getChallenge(String(req.params.slug).slice(0, 100), req.userId));
});
