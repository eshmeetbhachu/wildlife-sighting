import { Router } from 'express';
import { AppError } from '../../lib/errors.js';
import { requireAuth } from '../../middleware/require-auth.js';
import { findUserById, findUserByUsername, toCurrentUser, toPublicUser } from './users.service.js';

export const usersRouter = Router();

usersRouter.get('/me', requireAuth, async (req, res) => {
  const user = await findUserById(req.userId!);

  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Account no longer exists');
  }

  res.json({ user: toCurrentUser(user) });
});

usersRouter.get('/:username', async (req, res) => {
  const user = await findUserByUsername(req.params.username);

  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  }

  res.json({ user: toPublicUser(user) });
});
