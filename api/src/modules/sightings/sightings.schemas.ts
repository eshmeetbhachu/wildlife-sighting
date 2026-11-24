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

export const listQuerySchema = z.object({
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type CreateSightingInput = z.infer<typeof createSightingSchema>;
