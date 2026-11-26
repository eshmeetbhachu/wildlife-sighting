import { Router } from 'express';
import { z } from 'zod';
import { parse } from '../../lib/validation.js';
import { optionalAuth } from '../../middleware/optional-auth.js';
import { requireAuth } from '../../middleware/require-auth.js';
import { requireVerified } from '../../middleware/require-verified.js';
import { limits } from '../../middleware/rate-limit.js';
import { getSighting } from '../sightings/sightings.service.js';
import { addComment, deleteComment, listComments } from './comments.service.js';
import {
  identify,
  listIdentifications,
  withdrawIdentification,
} from './identifications.service.js';

// identifications and comments, nested under /api/sightings/:id
export const communityRouter = Router();

const identifySchema = z.object({ speciesId: z.number().int().positive() });

const commentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Write something first')
    .max(1000, 'Comments can be at most 1000 characters'),
});

const sightingId = (params: Record<string, unknown>) => String(params.id);

// after a vote the species or status may have changed, so the fresh sighting is sent back too
async function votingResult(id: string, viewerId: string) {
  return {
    sighting: await getSighting(id, viewerId),
    identifications: await listIdentifications(id),
  };
}

communityRouter.get('/:id/identifications', async (req, res) => {
  res.json({ identifications: await listIdentifications(sightingId(req.params)) });
});

// sets (or changes) the logged in user's identification
communityRouter.put(
  '/:id/identifications',
  requireAuth,
  requireVerified,
  limits.vote,
  async (req, res) => {
    const { speciesId } = parse(identifySchema, req.body);
    await identify(sightingId(req.params), req.userId!, speciesId);

    res.json(await votingResult(sightingId(req.params), req.userId!));
  },
);

communityRouter.delete(
  '/:id/identifications',
  requireAuth,
  requireVerified,
  limits.vote,
  async (req, res) => {
    await withdrawIdentification(sightingId(req.params), req.userId!);

    res.json(await votingResult(sightingId(req.params), req.userId!));
  },
);

communityRouter.get('/:id/comments', optionalAuth, async (req, res) => {
  res.json({ comments: await listComments(sightingId(req.params)) });
});

communityRouter.post(
  '/:id/comments',
  requireAuth,
  requireVerified,
  limits.comment,
  async (req, res) => {
    const { body } = parse(commentSchema, req.body);

    res.status(201).json({ comment: await addComment(sightingId(req.params), req.userId!, body) });
  },
);

communityRouter.delete('/:id/comments/:commentId', requireAuth, async (req, res) => {
  await deleteComment(sightingId(req.params), String(req.params.commentId), req.userId!);

  res.status(204).end();
});
