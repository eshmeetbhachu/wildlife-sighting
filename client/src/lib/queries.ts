import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  CurrentUser,
  LatLng,
  MapView,
  NearbySighting,
  Page,
  PublicUser,
  Sighting,
  Species,
  UserStats,
  Viewport,
} from '../types';
import { apiFetch } from './api';
import type { UploadedPhoto } from './photo';

export const queryKeys = {
  sightings: ['sightings'] as const,
  map: ['map'] as const,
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
