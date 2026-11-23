import type { RequestHandler } from 'express';
import { AppError } from '../lib/errors.js';
import { verifyAccessToken } from '../lib/tokens.js';

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    throw new AppError(401, 'UNAUTHORIZED', 'You need to be logged in');
  }

  req.userId = await verifyAccessToken(token);
  next();
};
