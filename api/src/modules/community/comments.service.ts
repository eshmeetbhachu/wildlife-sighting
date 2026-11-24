import { and, asc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/client.js';
import { comments, sightings, users } from '../../db/schema.js';
import { AppError } from '../../lib/errors.js';

const MAX_COMMENTS = 200;

const commentFields = {
  id: comments.id,
  body: comments.body,
  createdAt: comments.createdAt,
  user: { id: users.id, username: users.username },
};

export async function listComments(sightingId: string) {
  if (!z.uuid().safeParse(sightingId).success) return [];

  return db
    .select(commentFields)
    .from(comments)
    .innerJoin(users, eq(users.id, comments.userId))
    .where(and(eq(comments.sightingId, sightingId), isNull(comments.hiddenAt)))
    .orderBy(asc(comments.createdAt))
    .limit(MAX_COMMENTS);
}

export async function addComment(sightingId: string, userId: string, body: string) {
  const exists =
    z.uuid().safeParse(sightingId).success &&
    (
      await db
        .select({ id: sightings.id })
        .from(sightings)
        .where(and(eq(sightings.id, sightingId), isNull(sightings.hiddenAt)))
    ).length > 0;

  if (!exists) {
    throw new AppError(404, 'SIGHTING_NOT_FOUND', 'Sighting not found');
  }

  const [created] = await db
    .insert(comments)
    .values({ sightingId, userId, body })
    .returning({ id: comments.id });

  const [comment] = await db
    .select(commentFields)
    .from(comments)
    .innerJoin(users, eq(users.id, comments.userId))
    .where(eq(comments.id, created!.id));

  return comment!;
}

export async function deleteComment(sightingId: string, commentId: string, userId: string) {
  if (!z.uuid().safeParse(commentId).success) {
    throw new AppError(404, 'COMMENT_NOT_FOUND', 'Comment not found');
  }

  const [comment] = await db
    .select({ userId: comments.userId })
    .from(comments)
    .where(and(eq(comments.id, commentId), eq(comments.sightingId, sightingId)));

  if (!comment) {
    throw new AppError(404, 'COMMENT_NOT_FOUND', 'Comment not found');
  }

  if (comment.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only delete your own comments');
  }

  await db.delete(comments).where(eq(comments.id, commentId));
}
