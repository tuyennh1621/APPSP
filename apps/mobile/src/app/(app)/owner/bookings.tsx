import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { BookingCard } from '@/components/booking-card';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useConfirmBooking, useOwnerBookings } from '@/hooks/use-bookings';
import { nextDays } from '@/lib/format';
import { useAuth } from '@/stores/auth-store';

const DAYS = nextDays(7);
const STATUS = [
  { key: undefined, label: 'Tất cả' },
  { key: 'pending', label: 'Chờ xác nhận' },
  { key: 'confirmed', label: 'Đã xác nhận' },
  { key: 'cancelled', label: 'Đã hủy' },
] as const;

/** Chủ sân/admin: lịch đặt theo ngày, xác nhận nhanh. */
export default function OwnerBookingsScreen() {
  const role = useAuth((s) => s.user?.role);
  const [date, setDate] = useState(DAYS[0].date);
  const [status, setStatus] = useState<string | undefined>('pending');
  const bookings = useOwnerBookings({ date, status });
  const confirm = useConfirmBooking();
  const items = bookings.data?.items ?? [];

  if (role !== 'owner' && role !== 'admin') {
    return (
      <Screen>
        <StateView empty="Chỉ chủ sân mới xem được trang này." />
        <Button title="Về trang chủ" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Button title="‹ Quay lại" variant="outline" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <ThemedText type="subtitle" style={styles.title}>
        Quản lý lịch đặt
      </ThemedText>
      {role === 'admin' ? (
        <ThemedText type="small" themeColor="textSecondary">
          Bạn là admin nên thấy lịch đặt của mọi sân.
        </ThemedText>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {DAYS.map((d) => (
          <Chip key={d.date} label={`${d.weekday} ${d.label}`} selected={d.date === date} onPress={() => setDate(d.date)} />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {STATUS.map((s) => (
          <Chip key={s.label} label={s.label} selected={status === s.key} onPress={() => setStatus(s.key)} />
        ))}
      </ScrollView>

      <StateView
        loading={bookings.isLoading}
        error={bookings.error}
        onRetry={() => void bookings.refetch()}
        empty={!bookings.isLoading && !bookings.error && !items.length ? 'Không có lượt đặt nào.' : undefined}
      />

      {items.map((b) => (
        <BookingCard
          key={b.id}
          booking={b}
          showCustomer
          footer={
            b.canConfirm ? (
              <View style={styles.actions}>
                <Button
                  title="Xác nhận"
                  loading={confirm.isPending && confirm.variables === b.id}
                  onPress={() => confirm.mutate(b.id)}
                />
              </View>
            ) : null
          }
        />
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { lineHeight: 38 },
  chips: { gap: Spacing.two },
  actions: { marginTop: Spacing.two },
});
