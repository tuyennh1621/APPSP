import type { VenueSummary } from '@booking-sport/shared';
import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { Stars } from '@/components/stars';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDistance, formatVND } from '@/lib/format';
import { thumb } from '@/lib/upload';

export function VenueCard({ venue, index }: { venue: VenueSummary; index?: number }) {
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
      {venue.image ? (
        <Image source={{ uri: thumb(venue.image) }} style={styles.image} accessibilityLabel={`Ảnh ${venue.name}`} />
      ) : null}
      <View style={styles.body}>
        <View style={styles.top}>
          <ThemedText type="smallBold" style={styles.name} numberOfLines={2}>
            {index !== undefined ? `${index + 1}. ` : ''}
            {venue.name}
          </ThemedText>
          {venue.distanceM !== undefined ? (
            <ThemedText type="smallBold" style={{ color: theme.primary }}>
              {formatDistance(venue.distanceM)}
            </ThemedText>
          ) : null}
        </View>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {venue.address}
        </ThemedText>
        {venue.ratingCount ? (
          <View style={styles.rating}>
            <Stars value={venue.ratingAvg} />
            <ThemedText type="small" themeColor="textSecondary">
              {venue.ratingAvg.toFixed(1).replace('.', ',')} ({venue.ratingCount})
            </ThemedText>
          </View>
        ) : null}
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
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: Radius.lg, overflow: 'hidden' },
  image: { width: '100%', aspectRatio: 16 / 9 },
  body: { padding: Spacing.three, gap: Spacing.one },
  top: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  name: { flex: 1, fontSize: 16 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.two, marginVertical: Spacing.one },
  tag: { borderRadius: 999, paddingHorizontal: Spacing.two, paddingVertical: 2 },
});
