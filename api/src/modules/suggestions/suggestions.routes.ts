import { Router } from 'express';
import { z } from 'zod';
import { getSuggestionStatus, requestSuggestions } from '../../jobs/suggestions.js';
import { AppError } from '../../lib/errors.js';
import { assertGenuineUpload } from '../../lib/storage.js';
import { parse } from '../../lib/validation.js';
import { requireAuth } from '../../middleware/require-auth.js';
import { requireVerified } from '../../middleware/require-verified.js';
import { limits } from '../../middleware/rate-limit.js';

export const suggestionsRouter = Router();

const requestSchema = z.object({
  photo: z.object({
    publicId: z.string().min(1).max(200),
    version: z.number().int().positive(),
    signature: z.string().min(1).max(100),
  }),
});

// starts the model on a freshly uploaded photo, the client then polls for the result
suggestionsRouter.post('/', requireAuth, requireVerified, limits.suggestions, async (req, res) => {
  const { photo } = parse(requestSchema, req.body);
  assertGenuineUpload(photo);

  res.status(202).json({ jobId: await requestSuggestions(photo.publicId) });
});

suggestionsRouter.get('/:jobId', requireAuth, async (req, res) => {
  const result = await getSuggestionStatus(String(req.params.jobId));

  if (!result) {
    throw new AppError(404, 'SUGGESTIONS_NOT_FOUND', 'No suggestions for this photo');
  }

  res.json(result);
});
