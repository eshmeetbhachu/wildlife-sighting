import type { RequestHandler } from 'express';
import { verifyAccessToken } from '../lib/tokens.js';

// for public routes that show a bit more to a logged in user (like exact locations of their own sightings)
export const optionalAuth: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization;

  if (header?.startsWith('Bearer ')) {
    req.userId = await verifyAccessToken(header.slice(7)).catch(() => undefined);
  }

  next();
};
