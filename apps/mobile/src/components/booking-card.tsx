import { BOOKING_STATUS_LABEL, type BookingDto } from '@booking-sport/shared';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDateVN, formatVND } from '@/lib/format';

export function StatusBadge({ status }: { status: BookingDto['status'] }) {
  const theme = useTheme();
  const tone =
    status === 'confirmed'
      ? { bg: theme.primary, fg: theme.primaryText }
      : status === 'pending'
        ? { bg: '#F59E0B', fg: '#1F1300' }
        : { bg: theme.backgroundSelected, fg: theme.textSecondary };
  return (
    <View style={[styles.badge, { backgroundColor: tone.bg }]}>
      <ThemedText type="small" style={{ color: tone.fg, fontWeight: 700 }}>
        {BOOKING_STATUS_LABEL[status]}
      </ThemedText>
    </View>
  );
}

export function BookingCard({ booking, showCustomer, footer }: { booking: BookingDto; showCustomer?: boolean; footer?: React.ReactNode }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push({ pathname: '/bookings/[id]', params: { id: booking.id } })}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        pressed && { opacity: 0.85 },
      ]}>
      <View style={styles.row}>
        <ThemedText type="smallBold" style={styles.time}>
          {booking.startTime}–{booking.endTime}
        </ThemedText>
        <StatusBadge status={booking.status} />
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {formatDateVN(booking.date)}
      </ThemedText>
      <ThemedText type="smallBold">{booking.venue.name}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {booking.court.name}
        {booking.court.sportName ? ` · ${booking.court.sportName}` : ''} · {formatVND(booking.finalPrice)}
      </ThemedText>
      {showCustomer && booking.customer ? (
        <ThemedText type="small">
          Khách: {booking.customer.name} · {booking.customer.phone}
        </ThemedText>
      ) : null}
      {footer}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.one },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.two },
  time: { fontSize: 18 },
  badge: { borderRadius: 999, paddingHorizontal: Spacing.two, paddingVertical: 2 },
});
