import { Router, type CookieOptions, type Response } from 'express';
import { env } from '../../config/env.js';
import type { User } from '../../db/schema.js';
import { AppError } from '../../lib/errors.js';
import { parse } from '../../lib/validation.js';
import { limits } from '../../middleware/rate-limit.js';
import { findUserById, toCurrentUser } from '../users/users.service.js';
import { loginSchema, registerSchema } from './auth.schemas.js';
import {
  REFRESH_TOKEN_TTL_MS,
  authenticate,
  endSession,
  issueTokens,
  registerUser,
  rotateRefreshToken,
} from './auth.service.js';

type Tokens = { accessToken: string; refreshToken: string };

const COOKIE_NAME = 'refresh_token';

// httpOnly keeps it away from javascript, the path means it is only sent to auth routes
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/api/auth',
  maxAge: REFRESH_TOKEN_TTL_MS,
};

function sendSession(res: Response, user: User, tokens: Tokens, status = 200) {
  res.cookie(COOKIE_NAME, tokens.refreshToken, cookieOptions);
  res.status(status).json({ user: toCurrentUser(user), accessToken: tokens.accessToken });
}

export const authRouter = Router();

authRouter.post('/register', limits.signup, async (req, res) => {
  const input = parse(registerSchema, req.body);
  const user = await registerUser(input);

  sendSession(res, user, await issueTokens(user.id), 201);
});

authRouter.post('/login', limits.login, async (req, res) => {
  const input = parse(loginSchema, req.body);
  const user = await authenticate(input);

  sendSession(res, user, await issueTokens(user.id));
});

authRouter.post('/refresh', async (req, res) => {
  const token: string | undefined = req.cookies[COOKIE_NAME];

  if (!token) {
    throw new AppError(401, 'NO_SESSION', 'Not logged in');
  }

  try {
    const { userId, ...tokens } = await rotateRefreshToken(token);
    const user = await findUserById(userId);

    if (!user) {
      throw new AppError(401, 'NO_SESSION', 'Not logged in');
    }

    sendSession(res, user, tokens);
  } catch (err) {
    res.clearCookie(COOKIE_NAME, cookieOptions);
    throw err;
  }
});

authRouter.post('/logout', async (req, res) => {
  const token: string | undefined = req.cookies[COOKIE_NAME];

  if (token) {
    await endSession(token);
  }

  res.clearCookie(COOKIE_NAME, cookieOptions);
  res.status(204).end();
});
