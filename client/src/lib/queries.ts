import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CurrentUser, LatLng, Page, PublicUser, Sighting, UserStats } from '../types';
import { apiFetch } from './api';
import type { UploadedPhoto } from './photo';

export const queryKeys = {
  sightingLists: ['sightings', 'list'] as const,
  sightingList: (username?: string) => ['sightings', 'list', username ?? 'everyone'] as const,
  sighting: (id: string) => ['sightings', 'detail', id] as const,
  users: ['users'] as const,
  me: ['users', 'me'] as const,
  user: (username: string) => ['users', 'profile', username] as const,
};

// everyone's sightings, or one user's when a username is given
export function useSightingList(username?: string) {
  const path = username ? `/users/${encodeURIComponent(username)}/sightings` : '/sightings';

  return useInfiniteQuery({
    queryKey: queryKeys.sightingList(username),
    queryFn: ({ pageParam }) =>
      apiFetch<Page<Sighting>>(
        pageParam ? `${path}?cursor=${encodeURIComponent(pageParam)}` : path,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}

export function useSighting(id: string) {
  return useQuery({
    queryKey: queryKeys.sighting(id),
    queryFn: () => apiFetch<{ sighting: Sighting }>(`/sightings/${id}`).then((d) => d.sighting),
  });
}

export type CreateSightingInput = {
  photo: UploadedPhoto;
  speciesId: number | null;
  location: LatLng;
  locationSource: 'exif' | 'manual';
  observedAt: string;
  note: string;
};

export function useCreateSighting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateSightingInput) =>
      apiFetch<{ sighting: Sighting }>('/sightings', { method: 'POST', body: input }).then(
        (d) => d.sighting,
      ),
    onSuccess: (sighting) => {
      queryClient.setQueryData(queryKeys.sighting(sighting.id), sighting);
      queryClient.invalidateQueries({ queryKey: queryKeys.sightingLists });
      queryClient.invalidateQueries({ queryKey: queryKeys.users });
    },
  });
}

export function useDeleteSighting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => apiFetch(`/sightings/${id}`, { method: 'DELETE' }),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.sighting(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.sightingLists });
      queryClient.invalidateQueries({ queryKey: queryKeys.users });
    },
  });
}

export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: () => apiFetch<{ user: CurrentUser; stats: UserStats }>('/users/me'),
  });
}

export function useUserProfile(username: string) {
  return useQuery({
    queryKey: queryKeys.user(username),
    queryFn: () =>
      apiFetch<{ user: PublicUser; stats: UserStats }>(`/users/${encodeURIComponent(username)}`),
  });
}
