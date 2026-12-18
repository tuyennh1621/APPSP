import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BookingCard } from '@/components/booking-card';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useMyBookings } from '@/hooks/use-bookings';

export default function MyBookingsScreen() {
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');
  const bookings = useMyBookings(scope);
  const items = bookings.data?.items ?? [];

  return (
    <Screen>
      <Button title="‹ Trang chủ" variant="outline" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <ThemedText type="subtitle" style={styles.title}>
        Lịch đặt của tôi
      </ThemedText>

      <View style={styles.tabs}>
        <Chip label="Sắp tới" selected={scope === 'upcoming'} onPress={() => setScope('upcoming')} />
        <Chip label="Đã qua" selected={scope === 'past'} onPress={() => setScope('past')} />
      </View>

      <StateView
        loading={bookings.isLoading}
        error={bookings.error}
        onRetry={() => void bookings.refetch()}
        empty={
          !bookings.isLoading && !bookings.error && !items.length
            ? scope === 'upcoming'
              ? 'Bạn chưa có lượt đặt nào sắp tới.'
              : 'Chưa có lượt đặt nào đã qua.'
            : undefined
        }
      />
      {!items.length && scope === 'upcoming' && !bookings.isLoading ? (
        <Button title="Tìm sân để đặt" onPress={() => router.replace('/')} />
      ) : null}

      {items.map((b) => (
        <BookingCard key={b.id} booking={b} />
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { lineHeight: 38 },
  tabs: { flexDirection: 'row', gap: Spacing.two },
});
