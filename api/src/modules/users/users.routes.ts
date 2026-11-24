import { Router } from 'express';
import { AppError } from '../../lib/errors.js';
import { parse } from '../../lib/validation.js';
import { optionalAuth } from '../../middleware/optional-auth.js';
import { requireAuth } from '../../middleware/require-auth.js';
import { listQuerySchema } from '../sightings/sightings.schemas.js';
import { getLifeList, getUserStats, listSightings } from '../sightings/sightings.service.js';
import { findUserById, findUserByUsername, toCurrentUser, toPublicUser } from './users.service.js';

export const usersRouter = Router();

async function findUserOr404(username: string) {
  const user = await findUserByUsername(username);

  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  }

  return user;
}

usersRouter.get('/me', requireAuth, async (req, res) => {
  const user = await findUserById(req.userId!);

  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Account no longer exists');
  }

  res.json({ user: toCurrentUser(user), ...(await getUserStats(user.id)) });
});

usersRouter.get('/:username', async (req, res) => {
  const user = await findUserOr404(String(req.params.username));

  res.json({ user: toPublicUser(user), ...(await getUserStats(user.id)) });
});

usersRouter.get('/:username/sightings', optionalAuth, async (req, res) => {
  const user = await findUserOr404(String(req.params.username));
  const { cursor, limit, status } = parse(listQuerySchema, req.query);

  res.json(await listSightings({ cursor, limit, status, userId: user.id, viewerId: req.userId }));
});

usersRouter.get('/:username/life-list', async (req, res) => {
  const user = await findUserOr404(String(req.params.username));

  res.json({ lifeList: await getLifeList(user.id) });
});
