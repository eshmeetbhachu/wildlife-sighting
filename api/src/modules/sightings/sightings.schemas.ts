import { z } from 'zod';

// small allowance for phones whose clock runs a little ahead
const FUTURE_SLACK_MS = 5 * 60 * 1000;

export const createSightingSchema = z.object({
  // straight from cloudinary's upload response
  photo: z.object({
    publicId: z.string().min(1).max(200),
    version: z.number().int().positive(),
    signature: z.string().min(1).max(100),
    width: z.number().int().positive().max(20000),
    height: z.number().int().positive().max(20000),
  }),
  speciesId: z.number().int().positive().nullable(),
  location: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }),
  locationSource: z.enum(['exif', 'manual']),
  observedAt: z.coerce
    .date()
    .refine((d) => d.getTime() <= Date.now() + FUTURE_SLACK_MS, 'Date can’t be in the future')
    .refine((d) => d.getFullYear() >= 1990, 'Date looks too old'),
  note: z
    .string()
    .trim()
    .max(500, 'Note must be at most 500 characters')
    .transform((s) => s || null)
    .nullable()
    .default(null),
});

// "unknown" matches sightings where the poster wasn't sure of the species
export const FILTER_GROUPS = [
  'bird',
  'mammal',
  'reptile',
  'amphibian',
  'insect',
  'other',
  'unknown',
] as const;

// filters shared by the list, the map and "near me", all from the query string
export const filtersSchema = z.object({
  // comma separated, e.g. ?group=bird,mammal
  group: z
    .string()
    .optional()
    .transform((s) => (s ? s.split(',') : []))
    .pipe(z.array(z.enum(FILTER_GROUPS))),
  speciesId: z.coerce.number().int().positive().optional(),
  status: z.enum(['needs_id', 'verified']).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

// "minLng,minLat,maxLng,maxLat", the same order leaflet and postgis use
export const bboxSchema = z
  .string()
  .transform((s) => s.split(',').map(Number))
  .pipe(
    z.tuple([
      z.number().min(-180).max(180),
      z.number().min(-90).max(90),
      z.number().min(-180).max(180),
      z.number().min(-90).max(90),
    ]),
  )
  .refine(([minLng, minLat, maxLng, maxLat]) => minLng < maxLng && minLat < maxLat, {
    message: 'bbox min values must be smaller than max values',
  });

export const listQuerySchema = filtersSchema.extend({
  bbox: bboxSchema.optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const mapQuerySchema = filtersSchema.extend({
  bbox: bboxSchema,
  zoom: z.coerce.number().int().min(0).max(22),
});

export const nearbyQuerySchema = filtersSchema.extend({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radiusKm: z.coerce.number().min(0.1).max(50).default(5),
});

export type CreateSightingInput = z.infer<typeof createSightingSchema>;
export type Filters = z.infer<typeof filtersSchema>;
export type Bbox = z.infer<typeof bboxSchema>;
