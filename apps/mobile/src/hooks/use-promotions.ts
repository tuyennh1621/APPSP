import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PromotionDto, PromotionPreview, RevenueReport } from '@booking-sport/shared';
import type { z } from 'zod';
import type { CreatePromotionSchema } from '@booking-sport/shared';

import { api } from '@/lib/api';

export function usePreviewPromotion() {
  return useMutation({
    mutationFn: async (input: { code: string; courtId: string; date: string; slots: string[] }) =>
      (await api.post<PromotionPreview>('/promotions/preview', input)).data,
  });
}

export function useMyPromotions() {
  return useQuery({
    queryKey: ['promotions'],
    queryFn: async () => (await api.get<PromotionDto[]>('/owner/promotions')).data,
  });
}

export function useCreatePromotion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: z.input<typeof CreatePromotionSchema>) =>
      (await api.post<PromotionDto>('/promotions', input)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['promotions'] }),
  });
}

export function useUpdatePromotion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: { id: string; active?: boolean; endsAt?: string }) =>
      (await api.patch<PromotionDto>(`/promotions/${id}`, input)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['promotions'] }),
  });
}

export function useRevenueReport(params: { from: string; to: string; venueId?: string }) {
  return useQuery({
    queryKey: ['report', params],
    queryFn: async () => (await api.get<RevenueReport>('/owner/reports/revenue', { params })).data,
  });
}
