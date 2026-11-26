import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { LocationPicker } from '../components/sightings/maps';
import { SpeciesPicker } from '../components/sightings/SpeciesPicker';
import { SuggestionChips } from '../components/sightings/SuggestionChips';
import { Button } from '../components/ui/Button';
import { FormError } from '../components/ui/FormError';
import { formErrors, type FieldErrors } from '../lib/api';
import { toDateTimeInputValue } from '../lib/format';
import {
  MAX_PHOTO_BYTES,
  locationHintFor,
  readPhotoMetadata,
  uploadPhoto,
  type LocationHint,
  type UploadedPhoto,
} from '../lib/photo';
import { useCreateSighting } from '../lib/queries';
import { useSpeciesSuggestions } from '../lib/suggestions';
import type { LatLng, Species } from '../types';
import { useAuth } from '../auth/auth-context';
import { usePageTitle } from '../hooks/usePageTitle';

type UploadState =
  | { status: 'idle' }
  | { status: 'uploading'; progress: number }
  | { status: 'done'; photo: UploadedPhoto }
  | { status: 'error'; message: string };

export function NewSightingPage() {
  usePageTitle('Add a sighting');
  const { user } = useAuth();
  const navigate = useNavigate();
  const createSighting = useCreateSighting();

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [upload, setUpload] = useState<UploadState>({ status: 'idle' });

  const [location, setLocation] = useState<LatLng | null>(null);
  const [locationSource, setLocationSource] = useState<'exif' | 'manual'>('manual');
  const [editingLocation, setEditingLocation] = useState(false);
  const [locationHint, setLocationHint] = useState<LocationHint | null>(null);
  const [observedAt, setObservedAt] = useState(() => toDateTimeInputValue(new Date()));
  const [takenFromPhoto, setTakenFromPhoto] = useState(false);

  const [species, setSpecies] = useState<Species | null>(null);
  const [notSure, setNotSure] = useState(false);
  const [note, setNote] = useState('');

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);

  // when the photo changes mid-upload, results from the old upload are ignored
  const uploadRun = useRef(0);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function startUpload(photo: File) {
    const run = ++uploadRun.current;
    setUpload({ status: 'uploading', progress: 0 });

    try {
      const uploaded = await uploadPhoto(photo, (progress) => {
        if (run === uploadRun.current) setUpload({ status: 'uploading', progress });
      });
      if (run === uploadRun.current) setUpload({ status: 'done', photo: uploaded });
    } catch (err) {
      if (run === uploadRun.current) {
        setUpload({ status: 'error', message: (err as Error).message });
      }
    }
  }

  async function handlePhoto(e: ChangeEvent<HTMLInputElement>, fromCamera: boolean) {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;

    if (!picked.type.startsWith('image/') || picked.size > MAX_PHOTO_BYTES) {
      setError('Please pick an image under 15 MB');
      return;
    }

    setError(null);
    setFile(picked);
    setPreviewUrl(URL.createObjectURL(picked));

    // upload and exif reading run side by side
    startUpload(picked);

    const metadata = await readPhotoMetadata(picked);
    const hint = locationHintFor(metadata, fromCamera);

    setLocation(metadata.location);
    setLocationSource(metadata.location ? 'exif' : 'manual');
    setEditingLocation(!metadata.location);
    setLocationHint(hint);
    setTakenFromPhoto(Boolean(metadata.takenAt));

    if (metadata.takenAt) {
      setObservedAt(toDateTimeInputValue(metadata.takenAt));
    } else if (fromCamera) {
      setObservedAt(toDateTimeInputValue(new Date()));
    }

    // a photo taken just now was taken right here, so the phone's position is the right one
    if (hint === 'camera') locateMe();
  }

  function pickLocation(point: LatLng) {
    setLocation(point);
    setLocationSource('manual');
  }

  function locateMe() {
    navigator.geolocation.getCurrentPosition(
      (pos) => pickLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setError('Could not get your location, tap the map instead'),
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  }

  // the model starts as soon as the photo has finished uploading
  const suggestions = useSpeciesSuggestions(upload.status === 'done' ? upload.photo : null);

  const ready = upload.status === 'done' && location !== null && (species !== null || notSure);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!ready) return;

    setError(null);
    setFieldErrors({});

    createSighting.mutate(
      {
        photo: upload.photo,
        speciesId: notSure ? null : species!.id,
        location,
        locationSource,
        observedAt: new Date(observedAt).toISOString(),
        note,
      },
      {
        onSuccess: (sighting) => navigate(`/sightings/${sighting.id}`),
        onError: (err) => {
          const { fields, message } = formErrors(err);
          setFieldErrors(fields);
          setError(message ?? 'Please fix the highlighted fields');
        },
      },
    );
  }

  if (user && !user.emailVerified) {
    return (
      <div className="mx-auto max-w-3xl">
        <h1 className="mb-6 text-2xl font-semibold">Add a sighting</h1>
        <p className="text-sm text-muted">
          Once your email is confirmed you can post sightings. Use the link in the email we sent
          you, then come back here.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-2xl font-semibold">Add a sighting</h1>

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-line bg-surface p-5 sm:p-8"
      >
        <FormError message={error} />

        <div className="grid gap-6 sm:grid-cols-[220px_1fr]">
          <div className="space-y-2">
            <PhotoField file={file} previewUrl={previewUrl} onPick={(e) => handlePhoto(e, false)} />
            <CameraButton onPick={(e) => handlePhoto(e, true)} />
          </div>

          <div className="space-y-3 text-sm">
            <p className="font-medium">Photo</p>

            {!file && (
              <p className="text-muted">
                Pick a photo to start. Location and time are read from it when possible.
              </p>
            )}

            {upload.status === 'uploading' && (
              <div className="space-y-1">
                <div className="h-1.5 overflow-hidden rounded-full bg-canvas">
                  <div
                    className="h-full bg-accent transition-[width]"
                    style={{ width: `${upload.progress}%` }}
                  />
                </div>
                <p className="text-xs text-muted">Uploading {upload.progress}%</p>
              </div>
            )}

            {upload.status === 'done' && <p className="text-accent">✓ Photo uploaded</p>}

            {upload.status === 'error' && file && (
              <p className="text-danger">
                {upload.message}{' '}
                <button
                  type="button"
                  className="font-medium underline"
                  onClick={() => startUpload(file)}
                >
                  Retry
                </button>
              </p>
            )}

            {file && locationSource === 'exif' && !editingLocation && (
              <p className="text-accent">
                ✓ Location from photo{' '}
                <button
                  type="button"
                  className="text-muted underline"
                  onClick={() => setEditingLocation(true)}
                >
                  Change
                </button>
              </p>
            )}

            {takenFromPhoto && <p className="text-accent">✓ Time from photo</p>}
          </div>
        </div>

        {file && editingLocation && (
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-4">
              <p className="text-sm font-medium">
                Where did you see it? <span className="font-normal text-muted">Tap the map</span>
              </p>
              <button
                type="button"
                onClick={locateMe}
                className="text-sm font-medium text-accent hover:underline"
              >
                Use my location
              </button>
            </div>
            {locationHint && (
              <LocationHintText hint={locationHint} hasLocation={Boolean(location)} />
            )}
            <LocationPicker value={location} onChange={pickLocation} />
            {fieldErrors.location && (
              <p className="text-xs text-danger">Pick a location on the map</p>
            )}
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="observed-at" className="block text-sm font-medium">
            When
          </label>
          <input
            id="observed-at"
            type="datetime-local"
            value={observedAt}
            max={toDateTimeInputValue(new Date())}
            onChange={(e) => {
              setObservedAt(e.target.value);
              setTakenFromPhoto(false);
            }}
            className="h-10 rounded-lg border border-line bg-surface px-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
            required
          />
          {fieldErrors.observedAt && (
            <p className="text-xs text-danger">{fieldErrors.observedAt[0]}</p>
          )}
        </div>

        <div className="space-y-2">
          <SpeciesPicker
            value={species}
            onChange={setSpecies}
            disabled={notSure}
            error={fieldErrors.speciesId?.[0]}
          />
          <SuggestionChips
            state={suggestions}
            selectedId={notSure ? undefined : species?.id}
            onPick={(picked) => {
              setSpecies(picked);
              setNotSure(false);
            }}
          />
          <label className="flex w-fit items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={notSure}
              onChange={(e) => setNotSure(e.target.checked)}
              className="size-4 accent-[var(--accent)]"
            />
            Not sure what it is
          </label>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="note" className="block text-sm font-medium">
            Note <span className="font-normal text-muted">(optional)</span>
          </label>
          <textarea
            id="note"
            rows={3}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What was it doing? Anything that helps identify it"
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/20"
          />
          <p className="text-right text-xs text-muted">{note.length}/500</p>
        </div>

        <div className="flex items-center justify-end gap-4">
          {!ready && file && (
            <p className="text-xs text-muted">{missingHint(upload, location, species, notSure)}</p>
          )}
          <Button type="submit" disabled={!ready} loading={createSighting.isPending}>
            Post sighting
          </Button>
        </div>
      </form>
    </div>
  );
}

// tells the user why the post button is still disabled
function missingHint(
  upload: UploadState,
  location: LatLng | null,
  species: Species | null,
  notSure: boolean,
) {
  if (upload.status === 'uploading') return 'Waiting for the photo to finish uploading…';
  if (upload.status !== 'done') return 'The photo needs to upload first';
  if (!location) return 'Tap the map to set where you saw it';
  if (!species && !notSure) return 'Pick a species or tick "Not sure"';
  return '';
}

function PhotoField({
  file,
  previewUrl,
  onPick,
}: {
  file: File | null;
  previewUrl: string | null;
  onPick: (e: ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <label className="group relative flex aspect-square cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-line bg-canvas text-center hover:border-accent">
      {previewUrl ? (
        <>
          <img
            src={previewUrl}
            alt="Selected photo"
            className="absolute inset-0 size-full object-cover"
          />
          <span className="absolute right-2 bottom-2 rounded-lg bg-surface/90 px-2 py-1 text-xs font-medium">
            Change
          </span>
        </>
      ) : (
        <span className="px-4 text-sm text-muted">
          <span className="block text-2xl">📷</span>
          Take or choose a photo
        </span>
      )}

      <input
        type="file"
        accept="image/*"
        onChange={onPick}
        className="sr-only"
        aria-label={file ? 'Change photo' : 'Choose photo'}
      />
    </label>
  );
}

// opens the camera straight away on phones (a file picker on computers)
function CameraButton({ onPick }: { onPick: (e: ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-medium hover:border-accent sm:hidden">
      <span aria-hidden>📸</span> Take a photo now
      <input
        type="file"
        accept="image/*"
        capture="environment"
        onChange={onPick}
        className="sr-only"
        aria-label="Take a photo with the camera"
      />
    </label>
  );
}

function LocationHintText({ hint, hasLocation }: { hint: LocationHint; hasLocation: boolean }) {
  if (hint === 'camera') {
    return (
      <p className="text-xs text-muted">
        {hasLocation
          ? 'Using where you are now, since the photo was just taken. Tap the map to adjust it.'
          : 'Getting your current location… allow location access, or tap the map.'}
      </p>
    );
  }

  if (hint === 'recent') {
    return (
      <p className="rounded-lg bg-accent-soft px-3 py-2 text-xs">
        This photo has no location data, but it was taken in the last hour. If you are still there,
        press <strong>Use my location</strong>. Otherwise tap the map.
      </p>
    );
  }

  return (
    <p className="text-xs text-muted">
      This photo has no location data. Phones leave it out when the camera&apos;s location setting
      is off, and apps like WhatsApp remove it when photos are shared. Tap the map to show where you
      saw it.
    </p>
  );
}
