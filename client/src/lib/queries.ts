import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  ChallengeDetail,
  ChallengeSummary,
  Comment,
  CurrentUser,
  Identification,
  LatLng,
  Leaderboard,
  LifeListEntry,
  MapView,
  ModelStats,
  ModerationQueue,
  NearbySighting,
  Page,
  Profile,
  ReportReason,
  Sighting,
  Species,
  Viewport,
} from '../types';
import { apiFetch } from './api';
import type { UploadedPhoto } from './photo';

export const queryKeys = {
  sightings: ['sightings'] as const,
  map: ['map'] as const,
  sightingList: (username?: string, status?: Sighting['status']) =>
    ['sightings', 'list', username ?? 'everyone', status ?? 'all'] as const,
  sighting: (id: string) => ['sightings', 'detail', id] as const,
  users: ['users'] as const,
  me: ['users', 'me'] as const,
  user: (username: string) => ['users', 'profile', username] as const,
};

// everyone's sightings, or one user's when a username is given; optionally only "needs id" ones
export function useSightingList(username?: string, status?: Sighting['status']) {
  const path = username ? `/users/${encodeURIComponent(username)}/sightings` : '/sightings';

  return useInfiniteQuery({
    queryKey: queryKeys.sightingList(username, status),
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams();
      if (status) params.set('status', status);
      if (pageParam) params.set('cursor', pageParam);
      return apiFetch<Page<Sighting>>(`${path}?${params}`);
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}

export function useSighting(id: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.sighting(id),
    queryFn: () => apiFetch<{ sighting: Sighting }>(`/sightings/${id}`).then((d) => d.sighting),
    enabled,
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
      queryClient.invalidateQueries({ queryKey: queryKeys.sightings });
      queryClient.invalidateQueries({ queryKey: queryKeys.map });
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
      queryClient.invalidateQueries({ queryKey: queryKeys.sightings });
      queryClient.invalidateQueries({ queryKey: queryKeys.map });
      queryClient.invalidateQueries({ queryKey: queryKeys.users });
    },
  });
}

export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: () => apiFetch<Profile<CurrentUser>>('/users/me'),
  });
}

export function useUserProfile(username: string) {
  return useQuery({
    queryKey: queryKeys.user(username),
    queryFn: () => apiFetch<Profile>(`/users/${encodeURIComponent(username)}`),
  });
}

export function useLifeList(username: string) {
  return useQuery({
    queryKey: ['users', 'life-list', username],
    queryFn: () =>
      apiFetch<{ lifeList: LifeListEntry[] }>(
        `/users/${encodeURIComponent(username)}/life-list`,
      ).then((d) => d.lifeList),
  });
}

export function useIdentifications(sightingId: string) {
  return useQuery({
    queryKey: ['identifications', sightingId],
    queryFn: () =>
      apiFetch<{ identifications: Identification[] }>(
        `/sightings/${sightingId}/identifications`,
      ).then((d) => d.identifications),
  });
}

type VoteResult = { sighting: Sighting; identifications: Identification[] };

// a vote can change the sighting's species and status, so everything showing it is refreshed
export function useVote(sightingId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (speciesId: number | null) =>
      speciesId === null
        ? apiFetch<VoteResult>(`/sightings/${sightingId}/identifications`, { method: 'DELETE' })
        : apiFetch<VoteResult>(`/sightings/${sightingId}/identifications`, {
            method: 'PUT',
            body: { speciesId },
          }),
    onSuccess: ({ sighting, identifications }) => {
      queryClient.setQueryData(queryKeys.sighting(sightingId), sighting);
      queryClient.setQueryData(['identifications', sightingId], identifications);
      queryClient.invalidateQueries({ queryKey: queryKeys.sightings });
      queryClient.invalidateQueries({ queryKey: queryKeys.map });
      queryClient.invalidateQueries({ queryKey: queryKeys.users });
      queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}

export function useComments(sightingId: string) {
  return useQuery({
    queryKey: ['comments', sightingId],
    queryFn: () =>
      apiFetch<{ comments: Comment[] }>(`/sightings/${sightingId}/comments`).then(
        (d) => d.comments,
      ),
  });
}

export function useAddComment(sightingId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: string) =>
      apiFetch<{ comment: Comment }>(`/sightings/${sightingId}/comments`, {
        method: 'POST',
        body: { body },
      }).then((d) => d.comment),
    onSuccess: (comment) => {
      queryClient.setQueryData<Comment[]>(['comments', sightingId], (old = []) => [
        ...old,
        comment,
      ]);
    },
  });
}

export function useDeleteComment(sightingId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (commentId: string) =>
      apiFetch(`/sightings/${sightingId}/comments/${commentId}`, { method: 'DELETE' }),
    onSuccess: (_data, commentId) => {
      queryClient.setQueryData<Comment[]>(['comments', sightingId], (old = []) =>
        old.filter((c) => c.id !== commentId),
      );
    },
  });
}

export function useLeaderboard() {
  return useQuery({
    queryKey: ['leaderboard'],
    queryFn: () => apiFetch<Leaderboard>('/leaderboard'),
  });
}

export function useModelStats() {
  return useQuery({
    queryKey: ['stats', 'model'],
    queryFn: () => apiFetch<ModelStats>('/stats/model'),
    staleTime: 5 * 60_000,
  });
}

// clusters and single sightings for what is on screen, keeps showing the old markers while loading
export function useMapView(viewport: Viewport | null, filters: Record<string, string>) {
  return useQuery({
    queryKey: ['map', viewport?.bbox, viewport?.zoom, filters],
    queryFn: () => {
      const params = new URLSearchParams({
        bbox: viewport!.bbox,
        zoom: String(viewport!.zoom),
        ...filters,
      });
      return apiFetch<MapView>(`/map?${params}`);
    },
    enabled: viewport !== null,
    placeholderData: keepPreviousData,
  });
}

// the side list: sightings inside the visible area, newest first
export function useAreaSightings(bbox: string | null, filters: Record<string, string>) {
  return useInfiniteQuery({
    queryKey: ['sightings', 'area', bbox, filters],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ bbox: bbox!, ...filters });
      if (pageParam) params.set('cursor', pageParam);
      return apiFetch<Page<Sighting>>(`/sightings?${params}`);
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: bbox !== null,
    placeholderData: keepPreviousData,
  });
}

export type NearMe = { center: LatLng; radiusKm: number };

export function useNearbySightings(near: NearMe | null, filters: Record<string, string>) {
  return useQuery({
    queryKey: ['sightings', 'nearby', near, filters],
    queryFn: () => {
      const params = new URLSearchParams({
        lat: String(near!.center.lat),
        lng: String(near!.center.lng),
        radiusKm: String(near!.radiusKm),
        ...filters,
      });
      return apiFetch<{ items: NearbySighting[] }>(`/sightings/nearby?${params}`).then(
        (d) => d.items,
      );
    },
    enabled: near !== null,
    placeholderData: keepPreviousData,
  });
}

export function useSpecies(id: number | null) {
  return useQuery({
    queryKey: ['species', 'byId', id],
    queryFn: () => apiFetch<{ species: Species }>(`/species/${id}`).then((d) => d.species),
    enabled: id !== null,
    staleTime: Infinity,
  });
}

type ReportTarget = { sightingId: string; commentId?: string };

export function useReport() {
  return useMutation({
    mutationFn: ({ sightingId, commentId, reason }: ReportTarget & { reason: ReportReason }) =>
      apiFetch(
        commentId
          ? `/sightings/${sightingId}/comments/${commentId}/report`
          : `/sightings/${sightingId}/report`,
        { method: 'POST', body: { reason } },
      ),
  });
}

export function useModerationQueue() {
  return useQuery({
    queryKey: ['admin', 'reports'],
    queryFn: () => apiFetch<ModerationQueue>('/admin/reports'),
  });
}

type ModerationAction = {
  kind: 'sightings' | 'comments';
  id: string;
  action: 'restore' | 'delete';
};

// restoring or deleting changes what everyone sees, so every list is refetched
export function useModerate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ kind, id, action }: ModerationAction) =>
      action === 'restore'
        ? apiFetch(`/admin/${kind}/${id}/restore`, { method: 'POST' })
        : apiFetch(`/admin/${kind}/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

export function useChallenges() {
  return useQuery({
    queryKey: ['challenges'],
    queryFn: () =>
      apiFetch<{ challenges: ChallengeSummary[] }>('/challenges').then((d) => d.challenges),
    staleTime: 5 * 60_000,
  });
}

export function useChallenge(slug: string) {
  return useQuery({
    queryKey: ['challenges', slug],
    queryFn: () => apiFetch<ChallengeDetail>(`/challenges/${encodeURIComponent(slug)}`),
  });
}
