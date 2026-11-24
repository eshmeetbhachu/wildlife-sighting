import { Router } from 'express';
import { z } from 'zod';
import { logger } from '../lib/logger.js';
import { parse } from '../lib/validation.js';
import { limits } from '../middleware/rate-limit.js';

export const clientErrorsRouter = Router();

const clientErrorSchema = z.object({
  message: z.string().max(500),
  stack: z.string().max(4000).optional(),
  url: z.string().max(500),
});

// the browser's error screen posts here, so crashes in the website end up in the same log
clientErrorsRouter.post('/', limits.clientError, (req, res) => {
  const report = parse(clientErrorSchema, req.body);

  logger.error({ clientError: report, userAgent: req.get('user-agent') }, 'website crashed');
  res.status(204).end();
});
