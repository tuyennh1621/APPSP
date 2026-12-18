import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { z } from 'zod';
import type {
  CourtDto,
  CreateVenueSchema,
  PricingRuleDto,
  PricingRuleInput,
  UpdateVenueInput,
  VenueDetail,
  VenueStatus,
  VenueSummary,
} from '@booking-sport/shared';

import { api } from '@/lib/api';

export function useMyVenues(status?: VenueStatus) {
  return useQuery({
    queryKey: ['manage', 'venues', status],
    queryFn: async () =>
      (await api.get<{ items: VenueSummary[]; total: number }>('/owner/venues', { params: { status, limit: 50 } })).data,
  });
}

export function usePricing(courtId: string) {
  return useQuery({
    queryKey: ['pricing', courtId],
    queryFn: async () => (await api.get<PricingRuleDto[]>(`/courts/${courtId}/pricing-rules`)).data,
    enabled: !!courtId,
  });
}

/** Mọi thay đổi ở khu quản lý: làm mới danh sách sân của tôi, chi tiết sân và danh sách công khai. */
function useRefresh() {
  const qc = useQueryClient();
  return (venueId?: string) => {
    void qc.invalidateQueries({ queryKey: ['manage'] });
    void qc.invalidateQueries({ queryKey: ['venues'] });
    if (venueId) void qc.invalidateQueries({ queryKey: ['venue', venueId] });
  };
}

export function useCreateVenue() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (input: z.input<typeof CreateVenueSchema>) => (await api.post<VenueDetail>('/venues', input)).data,
    onSuccess: (v) => refresh(v.id),
  });
}

export function useUpdateVenue(id: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (input: UpdateVenueInput) => (await api.patch<VenueDetail>(`/venues/${id}`, input)).data,
    onSuccess: () => refresh(id),
  });
}

export function useSetVenueStatus() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: VenueStatus }) =>
      (await api.patch<VenueDetail>(`/venues/${id}/status`, { status })).data,
    onSuccess: (v) => refresh(v.id),
  });
}

export function useCreateCourt(venueId: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (input: { name: string; sportId: string }) =>
      (await api.post<CourtDto>(`/venues/${venueId}/courts`, input)).data,
    onSuccess: () => refresh(venueId),
  });
}

export function useUpdateCourt(venueId: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ id, ...input }: { id: string; name?: string; status?: 'active' | 'maintenance' }) =>
      (await api.patch<CourtDto>(`/courts/${id}`, input)).data,
    onSuccess: () => refresh(venueId),
  });
}

export function useSavePricing(courtId: string, venueId: string) {
  const qc = useQueryClient();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (rules: PricingRuleInput[]) =>
      (await api.put<PricingRuleDto[]>(`/courts/${courtId}/pricing-rules`, { rules })).data,
    onSuccess: (data) => {
      qc.setQueryData(['pricing', courtId], data);
      void qc.invalidateQueries({ queryKey: ['availability', courtId] });
      refresh(venueId);
    },
  });
}
