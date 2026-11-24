import { useQuery } from '@tanstack/react-query';
import type { SpeciesSuggestion } from '../types';
import { apiFetch } from './api';
import type { UploadedPhoto } from './photo';

type JobResult =
  | { status: 'pending' }
  | { status: 'failed' }
  | {
      status: 'done';
      model: string;
      suggestions: SpeciesSuggestion[];
      notWildlife: { reason: string } | null;
    };

// poll once a second, and give up after about 30 seconds
const POLL_MS = 1000;
const MAX_WAIT_MS = 30_000;

export type SuggestionsState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'done'; suggestions: SpeciesSuggestion[]; notWildlife: string | null };

// asks the api to run the species model on an uploaded photo, then waits for the answer
export function useSpeciesSuggestions(photo: UploadedPhoto | null): SuggestionsState {
  const job = useQuery({
    queryKey: ['suggestions', 'job', photo?.publicId],
    queryFn: () =>
      apiFetch<{ jobId: string }>('/suggestions', {
        method: 'POST',
        body: {
          photo: {
            publicId: photo!.publicId,
            version: photo!.version,
            signature: photo!.signature,
          },
        },
      }),
    enabled: photo !== null,
    staleTime: Infinity,
    retry: false,
  });

  const jobId = job.data?.jobId;
  const queuedAt = job.dataUpdatedAt;

  const result = useQuery({
    queryKey: ['suggestions', 'result', jobId],
    queryFn: () => apiFetch<JobResult>(`/suggestions/${jobId}`),
    enabled: Boolean(jobId),
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.status === 'pending' && query.state.dataUpdatedAt - queuedAt < MAX_WAIT_MS
        ? POLL_MS
        : false,
  });

  if (!photo) return { status: 'idle' };
  if (job.isError || result.isError) return { status: 'unavailable' };

  const data = result.data;

  if (data?.status === 'done') {
    return {
      status: 'done',
      suggestions: data.suggestions,
      notWildlife: data.notWildlife?.reason ?? null,
    };
  }
  if (data?.status === 'failed') return { status: 'unavailable' };
  if (data?.status === 'pending' && result.dataUpdatedAt - queuedAt >= MAX_WAIT_MS) {
    return { status: 'unavailable' };
  }

  return { status: 'loading' };
}
