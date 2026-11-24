import { Router } from 'express';
import { optionalAuth } from '../../middleware/optional-auth.js';
import { getWeeklyLeaderboard } from './leaderboard.service.js';

export const leaderboardRouter = Router();

leaderboardRouter.get('/', optionalAuth, async (req, res) => {
  res.json(await getWeeklyLeaderboard(req.userId));
});
