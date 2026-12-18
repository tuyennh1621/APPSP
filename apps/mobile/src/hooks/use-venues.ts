import { useQuery } from '@tanstack/react-query';
import type { AvailabilitySlot, SportDto, VenueDetail, VenueSummary } from '@booking-sport/shared';

import { api } from '@/lib/api';

export function useSports() {
  return useQuery({
    queryKey: ['sports'],
    queryFn: async () => (await api.get<SportDto[]>('/sports')).data,
    staleTime: 10 * 60_000,
  });
}

export function useVenues(params: { q?: string; sportId?: string; lat?: number; lng?: number }) {
  return useQuery({
    queryKey: ['venues', params],
    queryFn: async () => {
      const { data } = await api.get<{ items: VenueSummary[]; total: number }>('/venues', {
        params: {
          q: params.q || undefined,
          sportId: params.sportId || undefined,
          lat: params.lat,
          lng: params.lng,
          radiusKm: params.lat !== undefined ? 50 : undefined,
          limit: 50,
        },
      });
      return data;
    },
  });
}

export function useVenue(id: string) {
  return useQuery({
    queryKey: ['venue', id],
    queryFn: async () => (await api.get<VenueDetail>(`/venues/${id}`)).data,
    enabled: !!id,
  });
}

export function useAvailability(courtId: string, date: string) {
  return useQuery({
    queryKey: ['availability', courtId, date],
    queryFn: async () =>
      (await api.get<AvailabilitySlot[]>(`/courts/${courtId}/availability`, { params: { date } })).data,
    staleTime: 15_000,
  });
}
