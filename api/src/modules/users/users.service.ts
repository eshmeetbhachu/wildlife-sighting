import { eq } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { users, type User } from '../../db/schema.js';

export async function findUserById(id: string) {
  const [user] = await db.select().from(users).where(eq(users.id, id));
  return user ?? null;
}

export async function isAdmin(userId?: string) {
  if (!userId) return false;

  const user = await findUserById(userId);
  return user?.role === 'admin';
}

export async function findUserByUsername(username: string) {
  const [user] = await db.select().from(users).where(eq(users.username, username.toLowerCase()));
  return user ?? null;
}

// what the logged in user sees about themselves
export function toCurrentUser(user: User) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    emailVerified: user.emailVerifiedAt !== null,
    createdAt: user.createdAt,
  };
}

// what anyone can see, never includes the email
export function toPublicUser(user: User) {
  return {
    id: user.id,
    username: user.username,
    createdAt: user.createdAt,
  };
}
