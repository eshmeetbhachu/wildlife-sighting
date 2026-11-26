import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { httpLogger } from './lib/logger.js';
import { errorHandler, notFound } from './middleware/error-handler.js';
import { apiLimiter } from './middleware/rate-limit.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { challengesRouter } from './modules/challenges/challenges.routes.js';
import { communityRouter } from './modules/community/community.routes.js';
import { leaderboardRouter } from './modules/leaderboard/leaderboard.routes.js';
import { adminRouter, reportsRouter } from './modules/moderation/moderation.routes.js';
import { mapRouter } from './modules/sightings/map.routes.js';
import { sightingsRouter } from './modules/sightings/sightings.routes.js';
import { speciesRouter } from './modules/species/species.routes.js';
import { statsRouter } from './modules/stats/stats.routes.js';
import { suggestionsRouter } from './modules/suggestions/suggestions.routes.js';
import { uploadsRouter } from './modules/uploads/uploads.routes.js';
import { usersRouter } from './modules/users/users.routes.js';
import { clientErrorsRouter } from './routes/client-errors.js';
import { devEmailsRouter } from './routes/dev-emails.js';
import { healthRouter } from './routes/health.js';
import { shareRouter } from './routes/share.js';

export const app = express();

app.set('trust proxy', env.TRUST_PROXY);

app.use(httpLogger);
app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: '20kb' }));
app.use(cookieParser());
app.use('/api', apiLimiter);

app.use('/api/health', healthRouter);
app.use('/api/client-errors', clientErrorsRouter);
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/species', speciesRouter);
app.use('/api/uploads', uploadsRouter);
app.use('/api/sightings', sightingsRouter);
app.use('/api/sightings', communityRouter);
app.use('/api/sightings', reportsRouter);
app.use('/api/admin', adminRouter);
app.use('/api/map', mapRouter);
app.use('/api/suggestions', suggestionsRouter);
app.use('/api/leaderboard', leaderboardRouter);
app.use('/api/challenges', challengesRouter);
app.use('/api/stats', statsRouter);

if (env.NODE_ENV !== 'production') {
  app.use('/api/dev/emails', devEmailsRouter);
}

// share links with link-preview tags, outside /api because they are opened directly
app.use('/s', apiLimiter, shareRouter);

app.use('/api', notFound);
app.use(errorHandler);
