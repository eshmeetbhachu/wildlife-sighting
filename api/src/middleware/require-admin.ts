import type { RequestHandler } from 'express';
import { AppError } from '../lib/errors.js';
import { isAdmin } from '../modules/users/users.service.js';

// goes after requireAuth; the role is read fresh from the database, not from the token
export const requireAdmin: RequestHandler = async (req, _res, next) => {
  if (!(await isAdmin(req.userId))) {
    throw new AppError(403, 'FORBIDDEN', 'Only admins can do this');
  }

  next();
};
