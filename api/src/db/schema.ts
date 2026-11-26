import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { geographyPoint } from './geography.js';

export const userRole = pgEnum('user_role', ['user', 'admin']);

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  username: text('username').notNull().unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  // admins can review reported sightings and comments
  role: userRole('role').notNull().default('user'),
  // set once the user clicks the link in the verification email; needed before posting
  emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

// one row per login session, only a hash of the token is stored
export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('refresh_tokens_user_id_idx').on(table.userId)],
);

export const emailTokenPurpose = pgEnum('email_token_purpose', ['verify_email', 'reset_password']);

// one-time links sent by email; like refresh tokens, only a hash is stored
export const emailTokens = pgTable(
  'email_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    purpose: emailTokenPurpose('purpose').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('email_tokens_user_id_idx').on(table.userId)],
);

export const speciesGroup = pgEnum('species_group', [
  'bird',
  'mammal',
  'reptile',
  'amphibian',
  'insect',
  'other',
]);

export const species = pgTable('species', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  commonName: text('common_name').notNull(),
  // also the key used to match the ml model's answers in phase 4
  scientificName: text('scientific_name').notNull().unique(),
  group: speciesGroup('group').notNull(),
  // a short note shown in the map side panel and on sighting pages
  description: text('description').notNull().default(''),
  // a wikipedia article for species without a hand-written description (and as "read more")
  wikipediaUrl: text('wikipedia_url'),
  // sensitive species only show an approximate location to other people
  isSensitive: boolean('is_sensitive').notNull().default(false),
});

export const sightingStatus = pgEnum('sighting_status', ['needs_id', 'verified']);
export const locationSource = pgEnum('location_source', ['exif', 'manual']);

export const sightings = pgTable(
  'sightings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    // null means the poster wasn't sure what it was
    speciesId: integer('species_id').references(() => species.id),
    status: sightingStatus('status').notNull().default('needs_id'),
    photoPublicId: text('photo_public_id').notNull().unique(),
    photoUrl: text('photo_url').notNull(),
    photoWidth: integer('photo_width').notNull(),
    photoHeight: integer('photo_height').notNull(),
    // exact spot, only ever shown to the person who posted it
    location: geographyPoint('location').notNull(),
    // what everyone else sees and searches on: snapped to a ~3 km grid for sensitive species,
    // so area and distance searches can't be used to narrow down the exact spot
    publicLocation: geographyPoint('public_location').notNull(),
    locationSource: locationSource('location_source').notNull(),
    observedAt: timestamp('observed_at', { withTimezone: true }).notNull(),
    note: text('note'),
    // set by the "is this wildlife" check, e.g. "a screenshot"; cleared once an admin reviews it
    photoFlag: text('photo_flag'),
    // hidden sightings are left out of every public list until an admin restores them
    hiddenAt: timestamp('hidden_at', { withTimezone: true }),
    // millisecond precision so it round-trips through js dates exactly (needed for the list cursor)
    createdAt: timestamp('created_at', { withTimezone: true, precision: 3 })
      .notNull()
      .default(sql`now()`),
  },
  (table) => [
    index('sightings_location_idx').using('gist', table.location),
    index('sightings_public_location_idx').using('gist', table.publicLocation),
    index('sightings_created_at_idx').on(table.createdAt.desc(), table.id.desc()),
    index('sightings_observed_at_idx').on(table.observedAt),
    index('sightings_user_id_idx').on(table.userId),
    index('sightings_species_id_idx').on(table.speciesId),
  ],
);

// the model's top guesses for a sighting's photo, kept apart from people's identifications
// so the model is only ever a hint and never counts as a vote
export const mlSuggestions = pgTable(
  'ml_suggestions',
  {
    sightingId: uuid('sighting_id')
      .notNull()
      .references(() => sightings.id, { onDelete: 'cascade' }),
    rank: integer('rank').notNull(),
    speciesId: integer('species_id')
      .notNull()
      .references(() => species.id),
    confidence: real('confidence').notNull(),
    model: text('model').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.sightingId, table.rank] })],
);

// one current vote per person per sighting; the sighting's species and status are worked out from these
export const identifications = pgTable(
  'identifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sightingId: uuid('sighting_id')
      .notNull()
      .references(() => sightings.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    speciesId: integer('species_id')
      .notNull()
      .references(() => species.id),
    // reset when someone changes their vote, used to break ties in favour of the earlier species
    createdAt: timestamp('created_at', { withTimezone: true, precision: 3 })
      .notNull()
      .default(sql`now()`),
  },
  (table) => [uniqueIndex('identifications_sighting_user_idx').on(table.sightingId, table.userId)],
);

export const comments = pgTable(
  'comments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sightingId: uuid('sighting_id')
      .notNull()
      .references(() => sightings.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    hiddenAt: timestamp('hidden_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('comments_sighting_id_idx').on(table.sightingId, table.createdAt)],
);

export const reportReason = pgEnum('report_reason', [
  'not_wildlife',
  'inappropriate',
  'spam',
  'wrong_location',
]);

// one report per person per sighting or comment; enough open reports hide the content
export const reports = pgTable(
  'reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    // exactly one of these two is set
    sightingId: uuid('sighting_id').references(() => sightings.id, { onDelete: 'cascade' }),
    commentId: uuid('comment_id').references(() => comments.id, { onDelete: 'cascade' }),
    reporterId: uuid('reporter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    reason: reportReason('reason').notNull(),
    // set when an admin restores the content, so old reports stop counting
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('reports_sighting_reporter_idx').on(table.sightingId, table.reporterId),
    uniqueIndex('reports_comment_reporter_idx').on(table.commentId, table.reporterId),
    check('reports_one_target', sql`(${table.sightingId} IS NULL) <> (${table.commentId} IS NULL)`),
  ],
);

// a time-limited event in one area, like a campus bioblitz; sightings count automatically
export const challenges = pgTable('challenges', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  // the area is a circle, which is easy to set up and fast to check with ST_DWithin
  center: geographyPoint('center').notNull(),
  radiusM: integer('radius_m').notNull(),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
  endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
export type Species = typeof species.$inferSelect;
export type Sighting = typeof sightings.$inferSelect;
export type Challenge = typeof challenges.$inferSelect;
