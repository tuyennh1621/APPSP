import { useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useEffect } from 'react';

import { onPushOpened, registerForPush } from '@/lib/push';

export default function AppLayout() {
  const qc = useQueryClient();

  useEffect(() => {
    // Đăng nhập xong: đăng ký nhận thông báo đẩy (chỉ chạy trên bản build điện thoại)
    void registerForPush();
    return onPushOpened((data) => {
      void qc.invalidateQueries({ queryKey: ['notifications'] });
      if (data.bookingId) router.push({ pathname: '/bookings/[id]', params: { id: data.bookingId } });
      else if (data.venueId) router.push({ pathname: '/venues/[id]', params: { id: data.venueId } });
    });
  }, [qc]);

  return <Stack screenOptions={{ headerShown: false }} />;
}
