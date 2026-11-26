import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email'));

const username = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.string().regex(/^[a-z0-9_]{3,20}$/, '3–20 characters: letters, numbers and underscores'));

// bcrypt ignores anything after 72 bytes, so cap it there
const newPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters');

export const registerSchema = z.object({ username, email, password: newPassword });

const linkToken = z.string().min(10).max(200);

export const verifyEmailSchema = z.object({ token: linkToken });
export const forgotPasswordSchema = z.object({ email });
export const resetPasswordSchema = z.object({ token: linkToken, password: newPassword });

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
