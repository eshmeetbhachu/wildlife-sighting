import type { RequestHandler } from 'express';
import { AppError } from '../lib/errors.js';
import { findUserById } from '../modules/users/users.service.js';

// goes after requireAuth on everything that adds content: posting, voting, commenting, reporting
export const requireVerified: RequestHandler = async (req, _res, next) => {
  const user = await findUserById(req.userId!);

  if (!user?.emailVerifiedAt) {
    throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Confirm your email address first');
  }

  next();
};
