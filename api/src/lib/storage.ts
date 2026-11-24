import { timingSafeEqual } from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { AppError } from './errors.js';

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});

export const UPLOAD_FOLDER = 'wildlife/sightings';
const ALLOWED_FORMATS = 'jpg,png,webp,heic';

// parameters the browser needs to upload one photo straight to cloudinary
export function signUpload() {
  const params = {
    timestamp: Math.round(Date.now() / 1000),
    folder: UPLOAD_FOLDER,
    allowed_formats: ALLOWED_FORMATS,
  };

  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`,
    apiKey: env.CLOUDINARY_API_KEY,
    signature: cloudinary.utils.api_sign_request(params, env.CLOUDINARY_API_SECRET),
    ...params,
  };
}

// cloudinary signs (public_id, version) in its upload response with our secret,
// so a valid signature proves the photo really was uploaded to our account
export function isGenuineUpload(publicId: string, version: number, signature: string) {
  const expected = cloudinary.utils.api_sign_request(
    { public_id: publicId, version },
    env.CLOUDINARY_API_SECRET,
  );

  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

export type UploadProof = { publicId: string; version: number; signature: string };

// throws unless the photo is a genuine upload into our sightings folder
export function assertGenuineUpload({ publicId, version, signature }: UploadProof) {
  if (!publicId.startsWith(`${UPLOAD_FOLDER}/`) || !isGenuineUpload(publicId, version, signature)) {
    throw new AppError(400, 'INVALID_UPLOAD', 'The photo upload could not be verified');
  }
}

// a small jpeg for the species model, it shrinks images to 224px anyway
export function modelImageUrl(publicId: string) {
  return cloudinary.url(publicId, {
    transformation: [
      { width: 512, height: 512, crop: 'limit', quality: 'auto', fetch_format: 'jpg' },
    ],
  });
}

// always delivered through a transformation, which also strips any metadata (like gps) left in the file
export function photoUrl(publicId: string) {
  return cloudinary.url(publicId, {
    transformation: [
      { width: 2048, height: 2048, crop: 'limit', quality: 'auto', fetch_format: 'auto' },
    ],
  });
}

// fake sightings from `pnpm db:seed:demo` borrow another photo's url and have no image of their own
export const DEMO_PHOTO_PREFIX = 'demo/';

export function thumbnailUrl(publicId: string, fullUrl: string) {
  if (publicId.startsWith(DEMO_PHOTO_PREFIX)) return fullUrl;

  return cloudinary.url(publicId, {
    transformation: [
      {
        width: 600,
        height: 450,
        crop: 'fill',
        gravity: 'auto',
        quality: 'auto',
        fetch_format: 'auto',
      },
    ],
  });
}

export async function deletePhoto(publicId: string) {
  if (publicId.startsWith(DEMO_PHOTO_PREFIX)) return;

  await cloudinary.uploader.destroy(publicId, { invalidate: true });
}

// the 1200x630 picture shown in link previews on x, whatsapp and others
export function shareImageUrl(publicId: string) {
  if (publicId.startsWith(DEMO_PHOTO_PREFIX)) return null;

  return cloudinary.url(publicId, {
    transformation: [
      {
        width: 1200,
        height: 630,
        crop: 'fill',
        gravity: 'auto',
        quality: 'auto',
        fetch_format: 'jpg',
      },
    ],
  });
}
