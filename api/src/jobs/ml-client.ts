import { UnrecoverableError } from 'bullmq';
import { env } from '../config/env.js';

export type SpeciesLabel = { id: number; scientificName: string; commonName: string };

export type NotWildlife = { reason: string; confidence: number };

export type Prediction = {
  model: string;
  suggestions: { speciesId: number; confidence: number }[];
  // set when the photo very likely shows no animal (a screenshot, food...)
  notWildlife: NotWildlife | null;
};

type PredictResponse = {
  model: string;
  suggestions: { species_id: number; confidence: number }[];
  not_wildlife?: NotWildlife | null;
};

// the only place that talks to the python service; it never needs to know which model is behind it
export async function predictSpecies(
  imageUrl: string,
  species: SpeciesLabel[],
  requestId?: string,
): Promise<Prediction> {
  const res = await fetch(`${env.ML_SERVICE_URL}/predict`, {
    method: 'POST',
    // the ml service logs this id, so its log lines can be matched to the job
    headers: {
      'Content-Type': 'application/json',
      ...(requestId && { 'X-Request-Id': requestId }),
      ...(env.ML_API_KEY && { Authorization: `Bearer ${env.ML_API_KEY}` }),
    },
    body: JSON.stringify({
      image_url: imageUrl,
      top_k: 3,
      species: species.map((s) => ({
        id: s.id,
        scientific_name: s.scientificName,
        common_name: s.commonName,
      })),
    }),
    signal: AbortSignal.timeout(30_000),
  });

  if (!res.ok) {
    const message = `ML service responded ${res.status}: ${await res.text()}`;

    // a 4xx (like an unreadable image) will fail the same way every time, so bullmq skips the retries
    throw res.status < 500 ? new UnrecoverableError(message) : new Error(message);
  }

  const data = (await res.json()) as PredictResponse;

  return {
    model: data.model,
    suggestions: data.suggestions.map((s) => ({
      speciesId: s.species_id,
      confidence: s.confidence,
    })),
    notWildlife: data.not_wildlife ?? null,
  };
}
