import { Router } from 'express';
import { signUpload } from '../../lib/storage.js';
import { requireAuth } from '../../middleware/require-auth.js';

export const uploadsRouter = Router();

// the browser uploads the photo itself, the api only hands out a short-lived signature
uploadsRouter.post('/sign', requireAuth, (_req, res) => {
  res.json(signUpload());
});
