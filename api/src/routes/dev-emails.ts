import { Router } from 'express';
import { z } from 'zod';
import { recentEmails } from '../lib/email.js';
import { parse } from '../lib/validation.js';

// the emails that would have been sent, so links can be opened while developing and the smoke tests
// can verify an account. only mounted outside production (see app.ts)
export const devEmailsRouter = Router();

devEmailsRouter.get('/', (req, res) => {
  const { to } = parse(z.object({ to: z.email().optional() }), req.query);
  res.json({ emails: recentEmails(to) });
});
