import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BookingDto, CreateBookingInput } from '@booking-sport/shared';

import { api } from '@/lib/api';

type Page<T> = { items: T[]; total: number; page: number; limit: number };

export function useMyBookings(scope: 'upcoming' | 'past') {
  return useQuery({
    queryKey: ['bookings', 'me', scope],
    queryFn: async () => (await api.get<Page<BookingDto>>('/bookings/me', { params: { scope, limit: 50 } })).data,
  });
}

export function useBooking(id: string) {
  return useQuery({
    queryKey: ['booking', id],
    queryFn: async () => (await api.get<BookingDto>(`/bookings/${id}`)).data,
    enabled: !!id,
  });
}

export function useOwnerBookings(params: { date?: string; status?: string }) {
  return useQuery({
    queryKey: ['bookings', 'owner', params],
    queryFn: async () =>
      (await api.get<Page<BookingDto>>('/owner/bookings', { params: { ...params, limit: 100 } })).data,
  });
}

/** Sau mọi thay đổi booking: làm mới danh sách, chi tiết và lịch trống của sân đó. */
function useInvalidateBooking() {
  const qc = useQueryClient();
  return (b: BookingDto) => {
    qc.setQueryData(['booking', b.id], b);
    void qc.invalidateQueries({ queryKey: ['bookings'] });
    void qc.invalidateQueries({ queryKey: ['availability', b.court.id, b.date] });
  };
}

export function useCreateBooking() {
  const done = useInvalidateBooking();
  return useMutation({
    mutationFn: async (input: CreateBookingInput) => (await api.post<BookingDto>('/bookings', input)).data,
    onSuccess: done,
  });
}

export function useCancelBooking() {
  const done = useInvalidateBooking();
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) =>
      (await api.post<BookingDto>(`/bookings/${id}/cancel`, { reason })).data,
    onSuccess: done,
  });
}

export function useConfirmBooking() {
  const done = useInvalidateBooking();
  return useMutation({
    mutationFn: async (id: string) => (await api.post<BookingDto>(`/bookings/${id}/confirm`)).data,
    onSuccess: done,
  });
}
