import { and, eq, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { comments, reports, sightings } from '../../db/schema.js';
import { AppError } from '../../lib/errors.js';
import { thumbnailUrl } from '../../lib/storage.js';
import { removeSighting } from '../sightings/sightings.service.js';

// this many open reports from different people hide the content until an admin looks at it
export const REPORTS_TO_HIDE = 3;

export const REPORT_REASONS = ['not_wildlife', 'inappropriate', 'spam', 'wrong_location'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

const isUuid = (id: string) => z.uuid().safeParse(id).success;

async function openReportCount(target: { sightingId: string } | { commentId: string }) {
  const where =
    'sightingId' in target
      ? eq(reports.sightingId, target.sightingId)
      : eq(reports.commentId, target.commentId);

  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(reports)
    .where(and(where, isNull(reports.resolvedAt)));

  return row?.n ?? 0;
}

export async function reportSighting(sightingId: string, reporterId: string, reason: ReportReason) {
  const [sighting] = isUuid(sightingId)
    ? await db
        .select({ userId: sightings.userId })
        .from(sightings)
        .where(and(eq(sightings.id, sightingId), isNull(sightings.hiddenAt)))
    : [];

  if (!sighting) {
    throw new AppError(404, 'SIGHTING_NOT_FOUND', 'Sighting not found');
  }
  if (sighting.userId === reporterId) {
    throw new AppError(400, 'OWN_CONTENT', 'You can’t report your own sighting');
  }

  // reporting twice is harmless, the second one is just ignored
  await db.insert(reports).values({ sightingId, reporterId, reason }).onConflictDoNothing();

  if ((await openReportCount({ sightingId })) >= REPORTS_TO_HIDE) {
    await db.update(sightings).set({ hiddenAt: new Date() }).where(eq(sightings.id, sightingId));
  }
}

export async function reportComment(
  sightingId: string,
  commentId: string,
  reporterId: string,
  reason: ReportReason,
) {
  const [comment] =
    isUuid(sightingId) && isUuid(commentId)
      ? await db
          .select({ userId: comments.userId })
          .from(comments)
          .where(
            and(
              eq(comments.id, commentId),
              eq(comments.sightingId, sightingId),
              isNull(comments.hiddenAt),
            ),
          )
      : [];

  if (!comment) {
    throw new AppError(404, 'COMMENT_NOT_FOUND', 'Comment not found');
  }
  if (comment.userId === reporterId) {
    throw new AppError(400, 'OWN_CONTENT', 'You can’t report your own comment');
  }

  await db.insert(reports).values({ commentId, reporterId, reason }).onConflictDoNothing();

  if ((await openReportCount({ commentId })) >= REPORTS_TO_HIDE) {
    await db.update(comments).set({ hiddenAt: new Date() }).where(eq(comments.id, commentId));
  }
}

type ReasonCount = { reason: ReportReason; count: number };

type SightingQueueRow = {
  id: string;
  photo_public_id: string;
  photo_url: string;
  photo_flag: string | null;
  hidden: boolean;
  created_at: Date;
  username: string;
  common_name: string | null;
  reports: ReasonCount[];
};

type CommentQueueRow = {
  id: string;
  sighting_id: string;
  body: string;
  hidden: boolean;
  created_at: Date;
  username: string;
  common_name: string | null;
  reports: ReasonCount[];
};

// everything an admin should look at: hidden content, open reports and photos the model flagged
export async function getModerationQueue() {
  const sightingRows = await db.execute<SightingQueueRow>(sql`
    WITH open AS (
      SELECT sighting_id, reason, count(*)::int AS n
      FROM reports
      WHERE resolved_at IS NULL AND sighting_id IS NOT NULL
      GROUP BY sighting_id, reason
    )
    SELECT s.id, s.photo_public_id, s.photo_url, s.photo_flag, s.hidden_at IS NOT NULL AS hidden,
           s.created_at, u.username, sp.common_name,
           COALESCE((SELECT json_agg(json_build_object('reason', reason, 'count', n))
                     FROM open WHERE open.sighting_id = s.id), '[]') AS reports
    FROM sightings s
    JOIN users u ON u.id = s.user_id
    LEFT JOIN species sp ON sp.id = s.species_id
    WHERE s.hidden_at IS NOT NULL
       OR s.photo_flag IS NOT NULL
       OR EXISTS (SELECT 1 FROM open WHERE open.sighting_id = s.id)
    ORDER BY hidden DESC, s.created_at DESC
    LIMIT 100
  `);

  const commentRows = await db.execute<CommentQueueRow>(sql`
    WITH open AS (
      SELECT comment_id, reason, count(*)::int AS n
      FROM reports
      WHERE resolved_at IS NULL AND comment_id IS NOT NULL
      GROUP BY comment_id, reason
    )
    SELECT c.id, c.sighting_id, c.body, c.hidden_at IS NOT NULL AS hidden, c.created_at,
           u.username, sp.common_name,
           COALESCE((SELECT json_agg(json_build_object('reason', reason, 'count', n))
                     FROM open WHERE open.comment_id = c.id), '[]') AS reports
    FROM comments c
    JOIN users u ON u.id = c.user_id
    JOIN sightings s ON s.id = c.sighting_id
    LEFT JOIN species sp ON sp.id = s.species_id
    WHERE c.hidden_at IS NOT NULL OR EXISTS (SELECT 1 FROM open WHERE open.comment_id = c.id)
    ORDER BY hidden DESC, c.created_at DESC
    LIMIT 100
  `);

  return {
    sightings: sightingRows.rows.map((row) => ({
      id: row.id,
      thumbnailUrl: thumbnailUrl(row.photo_public_id, row.photo_url),
      photoFlag: row.photo_flag,
      hidden: row.hidden,
      createdAt: row.created_at,
      user: { username: row.username },
      speciesName: row.common_name,
      reports: row.reports,
    })),
    comments: commentRows.rows.map((row) => ({
      id: row.id,
      sightingId: row.sighting_id,
      body: row.body,
      hidden: row.hidden,
      createdAt: row.created_at,
      user: { username: row.username },
      speciesName: row.common_name,
      reports: row.reports,
    })),
  };
}

function notFound(): never {
  throw new AppError(404, 'NOT_FOUND', 'Nothing to review here');
}

// puts the content back and closes its reports, so they no longer count towards hiding it
export async function restoreSighting(id: string) {
  if (!isUuid(id)) notFound();

  const [restored] = await db
    .update(sightings)
    .set({ hiddenAt: null, photoFlag: null })
    .where(eq(sightings.id, id))
    .returning({ id: sightings.id });
  if (!restored) notFound();

  await db
    .update(reports)
    .set({ resolvedAt: new Date() })
    .where(and(eq(reports.sightingId, id), isNull(reports.resolvedAt)));
}

export async function restoreComment(id: string) {
  if (!isUuid(id)) notFound();

  const [restored] = await db
    .update(comments)
    .set({ hiddenAt: null })
    .where(eq(comments.id, id))
    .returning({ id: comments.id });
  if (!restored) notFound();

  await db
    .update(reports)
    .set({ resolvedAt: new Date() })
    .where(and(eq(reports.commentId, id), isNull(reports.resolvedAt)));
}

export async function deleteReportedSighting(id: string) {
  if (!isUuid(id) || !(await removeSighting(id))) notFound();
}

export async function deleteReportedComment(id: string) {
  if (!isUuid(id)) notFound();

  const [deleted] = await db
    .delete(comments)
    .where(eq(comments.id, id))
    .returning({ id: comments.id });
  if (!deleted) notFound();
}
