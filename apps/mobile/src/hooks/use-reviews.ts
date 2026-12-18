import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BookingDto, ReviewDto, ReviewInput, ReviewSummary } from '@booking-sport/shared';

import { api } from '@/lib/api';

export function useVenueReviews(venueId: string) {
  return useQuery({
    queryKey: ['reviews', venueId],
    queryFn: async () =>
      (
        await api.get<{ summary: ReviewSummary; items: ReviewDto[]; total: number }>(`/venues/${venueId}/reviews`, {
          params: { limit: 20 },
        })
      ).data,
    enabled: !!venueId,
  });
}

export function useCreateReview(booking: BookingDto) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: ReviewInput) => (await api.post<ReviewDto>(`/bookings/${booking.id}/review`, input)).data,
    onSuccess: (review) => {
      qc.setQueryData<BookingDto>(['booking', booking.id], (b) => (b ? { ...b, canReview: false, reviewRating: review.rating } : b));
      void qc.invalidateQueries({ queryKey: ['bookings'] });
      void qc.invalidateQueries({ queryKey: ['reviews', booking.venue.id] });
      void qc.invalidateQueries({ queryKey: ['venue', booking.venue.id] });
      void qc.invalidateQueries({ queryKey: ['venues'] });
    },
  });
}

export function useReplyReview(venueId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, text }: { id: string; text: string }) =>
      (await api.post<ReviewDto>(`/reviews/${id}/reply`, { text })).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['reviews', venueId] }),
  });
}
