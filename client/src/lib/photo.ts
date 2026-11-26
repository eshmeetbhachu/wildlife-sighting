import exifr from 'exifr';
import type { LatLng } from '../types';
import { apiFetch } from './api';

export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;

// cloudinary's free plan rejects images over 10 MB, only matters when we can't resize
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_DIMENSION = 2048;

export type PhotoMetadata = {
  location: LatLng | null;
  takenAt: Date | null;
};

// gps position and capture time from the photo's exif data, either can be missing
export async function readPhotoMetadata(file: File): Promise<PhotoMetadata> {
  const [gps, tags] = await Promise.all([
    exifr.gps(file).catch(() => null),
    exifr.parse(file, ['DateTimeOriginal']).catch(() => null),
  ]);

  const hasGps =
    gps &&
    Number.isFinite(gps.latitude) &&
    Number.isFinite(gps.longitude) &&
    !(gps.latitude === 0 && gps.longitude === 0);

  const takenAt = tags?.DateTimeOriginal instanceof Date ? tags.DateTimeOriginal : null;

  return {
    location: hasGps ? { lat: gps.latitude, lng: gps.longitude } : null,
    takenAt: takenAt && !Number.isNaN(takenAt.getTime()) && takenAt <= new Date() ? takenAt : null,
  };
}

// why a photo has no location, so the form can say what to do next:
// camera = taken just now with the camera, so the phone's position is used instead
// recent = picked from the gallery, taken in the last hour, the user may still be there
// none = no location and no reason to think the user is still at the spot
export type LocationHint = 'camera' | 'recent' | 'none';

const RECENT_MS = 60 * 60 * 1000;

export function locationHintFor(
  metadata: PhotoMetadata,
  fromCamera: boolean,
  now = Date.now(),
): LocationHint | null {
  if (metadata.location) return null;
  if (fromCamera) return 'camera';
  if (metadata.takenAt && now - metadata.takenAt.getTime() < RECENT_MS) return 'recent';
  return 'none';
}

type PreparedPhoto = { blob: Blob; width: number; height: number };

// shrinks the photo to 2048px and re-encodes it as jpeg, which also drops all exif data (gps included)
async function preparePhoto(file: File): Promise<PreparedPhoto | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.85),
    );

    return blob ? { blob, width, height } : null;
  } catch {
    // the browser can't decode this format (e.g. HEIC in Chrome), so the original gets uploaded
    return null;
  }
}

type UploadSignature = {
  uploadUrl: string;
  apiKey: string;
  signature: string;
  timestamp: number;
  folder: string;
  allowed_formats: string;
};

export type UploadedPhoto = {
  publicId: string;
  version: number;
  signature: string;
  width: number;
  height: number;
};

type CloudinaryResponse = {
  public_id: string;
  version: number;
  signature: string;
  width: number;
  height: number;
  error?: { message: string };
};

// uses XMLHttpRequest instead of fetch because fetch can't report upload progress
function postWithProgress(url: string, form: FormData, onProgress: (percent: number) => void) {
  return new Promise<CloudinaryResponse>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };

    xhr.onload = () => {
      let body: CloudinaryResponse | null = null;

      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        // handled below
      }

      if (xhr.status < 300 && body) resolve(body);
      else reject(new Error(body?.error?.message ?? 'Upload failed, please try again'));
    };

    xhr.onerror = () => reject(new Error('Upload failed, check your connection'));
    xhr.send(form);
  });
}

export async function uploadPhoto(file: File, onProgress: (percent: number) => void) {
  const prepared = await preparePhoto(file);
  const blob = prepared?.blob ?? file;

  if (blob.size > MAX_UPLOAD_BYTES) {
    throw new Error('This photo is too large, please pick one under 10 MB');
  }

  const sig = await apiFetch<UploadSignature>('/uploads/sign', { method: 'POST' });

  // every signed parameter has to be sent exactly as it was signed
  const form = new FormData();
  form.append('file', blob);
  form.append('api_key', sig.apiKey);
  form.append('timestamp', String(sig.timestamp));
  form.append('signature', sig.signature);
  form.append('folder', sig.folder);
  form.append('allowed_formats', sig.allowed_formats);

  const res = await postWithProgress(sig.uploadUrl, form, onProgress);

  return {
    publicId: res.public_id,
    version: res.version,
    signature: res.signature,
    width: prepared?.width ?? res.width,
    height: prepared?.height ?? res.height,
  } satisfies UploadedPhoto;
}
