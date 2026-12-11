import type { VenueSummary } from '@booking-sport/shared';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDistance, formatVND } from '@/lib/format';

export function VenueCard({ venue }: { venue: VenueSummary }) {
  const theme = useTheme();
  return (
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push({ pathname: '/venues/[id]', params: { id: venue.id } })}
        style={({ pressed }) => [
          styles.card,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          pressed && { opacity: 0.8 },
        ]}>
        <View style={styles.top}>
          <ThemedText type="smallBold" style={styles.name} numberOfLines={2}>
            {venue.name}
          </ThemedText>
          {venue.distanceM !== undefined ? (
            <ThemedText type="small" themeColor="textSecondary">
              {formatDistance(venue.distanceM)}
            </ThemedText>
          ) : null}
        </View>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {venue.address}
        </ThemedText>
        <View style={styles.tags}>
          {venue.sports.map((s) => (
            <View key={s.id} style={[styles.tag, { backgroundColor: theme.backgroundSelected }]}>
              <ThemedText type="small">{s.name}</ThemedText>
            </View>
          ))}
          <ThemedText type="small" themeColor="textSecondary">
            {venue.courtCount} sân · {venue.openTime}–{venue.closeTime}
          </ThemedText>
        </View>
        <ThemedText type="smallBold" style={{ color: theme.primary }}>
          {venue.minPrice !== null ? `Từ ${formatVND(venue.minPrice)} / lượt` : 'Chưa có bảng giá'}
        </ThemedText>
      </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.one },
  top: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  name: { flex: 1, fontSize: 16 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.two, marginVertical: Spacing.one },
  tag: { borderRadius: 999, paddingHorizontal: Spacing.two, paddingVertical: 2 },
});
