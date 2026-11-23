import { and, eq, isNull, or } from 'drizzle-orm';
import { env } from '../../config/env.js';
import { db } from '../../db/client.js';
import { refreshTokens, users } from '../../db/schema.js';
import { AppError, isUniqueViolation, type FieldErrors } from '../../lib/errors.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { createRefreshToken, hashToken, signAccessToken } from '../../lib/tokens.js';
import type { LoginInput, RegisterInput } from './auth.schemas.js';

export const REFRESH_TOKEN_TTL_MS = env.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000;

// checked when the email doesn't exist, so a wrong email takes as long as a wrong password
const dummyHash = hashPassword('not-a-real-password');

const invalidSession = () =>
  new AppError(401, 'INVALID_SESSION', 'Your session has expired, please log in again');

export async function registerUser(input: RegisterInput) {
  const taken = await db
    .select({ email: users.email, username: users.username })
    .from(users)
    .where(or(eq(users.email, input.email), eq(users.username, input.username)));

  const fields: FieldErrors = {};

  if (taken.some((u) => u.email === input.email)) {
    fields.email = ['This email is already registered'];
  }
  if (taken.some((u) => u.username === input.username)) {
    fields.username = ['This username is taken'];
  }

  if (Object.keys(fields).length > 0) {
    throw new AppError(409, 'ACCOUNT_EXISTS', 'Account already exists', fields);
  }

  try {
    const [user] = await db
      .insert(users)
      .values({
        username: input.username,
        email: input.email,
        passwordHash: await hashPassword(input.password),
      })
      .returning();

    return user!;
  } catch (err) {
    // two signups with the same details at the same moment
    if (isUniqueViolation(err)) {
      throw new AppError(409, 'ACCOUNT_EXISTS', 'Account already exists');
    }
    throw err;
  }
}

export async function authenticate(input: LoginInput) {
  const [user] = await db.select().from(users).where(eq(users.email, input.email));
  const passwordOk = await verifyPassword(input.password, user?.passwordHash ?? (await dummyHash));

  // same message for both cases so the form can't be used to check which emails exist
  if (!user || !passwordOk) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password');
  }

  return user;
}

export async function issueTokens(userId: string) {
  const refreshToken = createRefreshToken();

  await db.insert(refreshTokens).values({
    userId,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
  });

  return { accessToken: await signAccessToken(userId), refreshToken };
}

// swaps a refresh token for a new pair, each refresh token works only once
export async function rotateRefreshToken(token: string) {
  const [stored] = await db
    .select()
    .from(refreshTokens)
    .where(eq(refreshTokens.tokenHash, hashToken(token)));

  if (!stored || stored.expiresAt < new Date()) {
    throw invalidSession();
  }

  // a used token showing up again means it was probably stolen, so end every session
  if (stored.revokedAt) {
    await revokeAllSessions(stored.userId);
    throw invalidSession();
  }

  // only one request can win this update, a second one racing with it counts as reuse
  const [used] = await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(refreshTokens.id, stored.id), isNull(refreshTokens.revokedAt)))
    .returning({ id: refreshTokens.id });

  if (!used) {
    await revokeAllSessions(stored.userId);
    throw invalidSession();
  }

  const tokens = await issueTokens(stored.userId);
  return { userId: stored.userId, ...tokens };
}

// logout deletes the row, so an old cookie after logout is just unknown, not treated as theft
export async function endSession(token: string) {
  await db.delete(refreshTokens).where(eq(refreshTokens.tokenHash, hashToken(token)));
}

async function revokeAllSessions(userId: string) {
  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));
}
