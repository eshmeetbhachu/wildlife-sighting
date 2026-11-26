import { and, eq, gt, isNull } from 'drizzle-orm';
import { env } from '../../config/env.js';
import { db } from '../../db/client.js';
import { emailTokens, refreshTokens, users, type User } from '../../db/schema.js';
import { linkEmail, sendEmail } from '../../lib/email.js';
import { AppError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { hashPassword } from '../../lib/password.js';
import { createRefreshToken, hashToken } from '../../lib/tokens.js';

type Purpose = 'verify_email' | 'reset_password';

const HOUR = 60 * 60 * 1000;
const LIFETIME: Record<Purpose, number> = { verify_email: 24 * HOUR, reset_password: HOUR / 2 };

const invalidLink = () =>
  new AppError(400, 'INVALID_LINK', 'This link is invalid or has expired. Ask for a new one.');

// a new link replaces older unused ones of the same kind, so only the latest email works
async function createLink(userId: string, purpose: Purpose, path: string) {
  const token = createRefreshToken();

  await db
    .update(emailTokens)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(emailTokens.userId, userId),
        eq(emailTokens.purpose, purpose),
        isNull(emailTokens.usedAt),
      ),
    );

  await db.insert(emailTokens).values({
    userId,
    purpose,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + LIFETIME[purpose]),
  });

  return `${env.CLIENT_URL}${path}?token=${token}`;
}

// marks the link as used in the same statement that checks it, so it works exactly once
async function useLink(token: string, purpose: Purpose) {
  const [used] = await db
    .update(emailTokens)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(emailTokens.tokenHash, hashToken(token)),
        eq(emailTokens.purpose, purpose),
        isNull(emailTokens.usedAt),
        gt(emailTokens.expiresAt, new Date()),
      ),
    )
    .returning({ userId: emailTokens.userId });

  if (!used) throw invalidLink();
  return used.userId;
}

export async function sendVerificationEmail(user: User) {
  const url = await createLink(user.id, 'verify_email', '/verify-email');

  await sendEmail(
    linkEmail(
      user.email,
      'Confirm your email for Wildlife Sighting Map',
      `Hi @${user.username}, confirm your email address to start posting sightings. The link works for 24 hours.`,
      'Confirm my email',
      url,
    ),
  );
}

// sign-up must not fail because an email couldn't be sent, the user can ask for it again
export function sendVerificationEmailInBackground(user: User) {
  sendVerificationEmail(user).catch((err) => {
    logger.error({ err, userId: user.id }, 'could not send verification email');
  });
}

export async function verifyEmail(token: string) {
  const userId = await useLink(token, 'verify_email');

  await db
    .update(users)
    .set({ emailVerifiedAt: new Date() })
    .where(and(eq(users.id, userId), isNull(users.emailVerifiedAt)));
}

// always answers the same way, so the form can't be used to find out which emails have accounts
export async function requestPasswordReset(email: string) {
  const [user] = await db.select().from(users).where(eq(users.email, email));
  if (!user) return;

  const url = await createLink(user.id, 'reset_password', '/reset-password');

  await sendEmail(
    linkEmail(
      user.email,
      'Reset your Wildlife Sighting Map password',
      `Hi @${user.username}, someone asked to reset the password for your account. The link works for 30 minutes.`,
      'Choose a new password',
      url,
    ),
  ).catch((err) => logger.error({ err, userId: user.id }, 'could not send reset email'));
}

export async function resetPassword(token: string, password: string) {
  const userId = await useLink(token, 'reset_password');
  const passwordHash = await hashPassword(password);
  const [user] = await db.select().from(users).where(eq(users.id, userId));

  await db.transaction(async (tx) => {
    // the link proved they own the address, so it counts as verified too
    await tx
      .update(users)
      .set({ passwordHash, emailVerifiedAt: user?.emailVerifiedAt ?? new Date() })
      .where(eq(users.id, userId));

    // a reset usually means the account may be compromised: log out everywhere
    await tx.delete(refreshTokens).where(eq(refreshTokens.userId, userId));
  });
}
