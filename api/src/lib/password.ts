import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';

// fewer rounds in tests so the suite stays fast
const ROUNDS = env.NODE_ENV === 'test' ? 4 : 12;

export function hashPassword(password: string) {
  return bcrypt.hash(password, ROUNDS);
}

export function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}
