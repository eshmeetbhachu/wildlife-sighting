import { Router } from 'express';
import { z } from 'zod';
import { parse } from '../../lib/validation.js';
import { limits } from '../../middleware/rate-limit.js';
import { requireAdmin } from '../../middleware/require-admin.js';
import { requireAuth } from '../../middleware/require-auth.js';
import { requireVerified } from '../../middleware/require-verified.js';
import {
  REPORT_REASONS,
  deleteReportedComment,
  deleteReportedSighting,
  getModerationQueue,
  reportComment,
  reportSighting,
  restoreComment,
  restoreSighting,
} from './reports.service.js';

const reportSchema = z.object({ reason: z.enum(REPORT_REASONS) });

// anyone logged in can report, mounted under /api/sightings
export const reportsRouter = Router();

reportsRouter.post('/:id/report', requireAuth, requireVerified, limits.report, async (req, res) => {
  const { reason } = parse(reportSchema, req.body);
  await reportSighting(String(req.params.id), req.userId!, reason);

  res.status(204).end();
});

reportsRouter.post(
  '/:id/comments/:commentId/report',
  requireAuth,
  requireVerified,
  limits.report,
  async (req, res) => {
    const { reason } = parse(reportSchema, req.body);
    await reportComment(String(req.params.id), String(req.params.commentId), req.userId!, reason);

    res.status(204).end();
  },
);

// the review queue, admins only, mounted under /api/admin
export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

adminRouter.get('/reports', async (_req, res) => {
  res.json(await getModerationQueue());
});

adminRouter.post('/sightings/:id/restore', async (req, res) => {
  await restoreSighting(String(req.params.id));
  res.status(204).end();
});

adminRouter.delete('/sightings/:id', async (req, res) => {
  await deleteReportedSighting(String(req.params.id));
  res.status(204).end();
});

adminRouter.post('/comments/:id/restore', async (req, res) => {
  await restoreComment(String(req.params.id));
  res.status(204).end();
});

adminRouter.delete('/comments/:id', async (req, res) => {
  await deleteReportedComment(String(req.params.id));
  res.status(204).end();
});
