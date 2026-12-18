import type { VenueStatus, VenueSummary } from '@booking-sport/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useMyVenues, useSetVenueStatus } from '@/hooks/use-manage';
import { useTheme } from '@/hooks/use-theme';
import { formatVND } from '@/lib/format';
import { VENUE_STATUS_LABEL } from '@/lib/labels';
import { useAuth } from '@/stores/auth-store';

export default function MyVenuesScreen() {
  const role = useAuth((s) => s.user?.role);
  const isAdmin = role === 'admin';
  const [status, setStatus] = useState<VenueStatus | undefined>(isAdmin ? 'pending' : undefined);
  const venues = useMyVenues(status);
  const setVenueStatus = useSetVenueStatus();
  const items = venues.data?.items ?? [];

  return (
    <Screen>
      <Button title="‹ Quay lại" variant="outline" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <ThemedText type="subtitle" style={styles.title}>
        {isAdmin ? 'Quản lý sân' : 'Sân của tôi'}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {isAdmin
          ? 'Admin thấy mọi sân. Duyệt sân mới để khách đặt được.'
          : 'Sân mới đăng ký sẽ chờ admin duyệt trước khi hiện cho khách.'}
      </ThemedText>

      <Button title="+ Đăng ký sân mới" onPress={() => router.push('/manage/venue-form')} />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label="Tất cả" selected={!status} onPress={() => setStatus(undefined)} />
        {(Object.keys(VENUE_STATUS_LABEL) as VenueStatus[]).map((s) => (
          <Chip key={s} label={VENUE_STATUS_LABEL[s]} selected={status === s} onPress={() => setStatus(s)} />
        ))}
      </ScrollView>

      <StateView
        loading={venues.isLoading}
        error={venues.error || setVenueStatus.error}
        onRetry={() => void venues.refetch()}
        empty={
          !venues.isLoading && !venues.error && !items.length
            ? isAdmin && status === 'pending'
              ? 'Không có sân nào chờ duyệt.'
              : 'Chưa có sân nào. Bấm "Đăng ký sân mới" để bắt đầu.'
            : undefined
        }
      />

      {items.map((v) => (
        <ManagedVenueCard
          key={v.id}
          venue={v}
          footer={
            isAdmin && v.status !== 'active' ? (
              <Button
                title="Duyệt sân"
                loading={setVenueStatus.isPending && setVenueStatus.variables?.id === v.id}
                onPress={() => setVenueStatus.mutate({ id: v.id, status: 'active' })}
              />
            ) : null
          }
        />
      ))}
    </Screen>
  );
}

function ManagedVenueCard({ venue, footer }: { venue: VenueSummary; footer?: React.ReactNode }) {
  const theme = useTheme();
  const tone =
    venue.status === 'active'
      ? { bg: theme.primary, fg: theme.primaryText }
      : venue.status === 'pending'
        ? { bg: '#F59E0B', fg: '#1F1300' }
        : { bg: theme.backgroundSelected, fg: theme.textSecondary };
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push({ pathname: '/manage/[venueId]', params: { venueId: venue.id } })}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        pressed && { opacity: 0.85 },
      ]}>
      <View style={styles.row}>
        <ThemedText type="smallBold" style={{ flex: 1, fontSize: 16 }}>
          {venue.name}
        </ThemedText>
        <View style={[styles.badge, { backgroundColor: tone.bg }]}>
          <ThemedText type="small" style={{ color: tone.fg, fontWeight: 700 }}>
            {VENUE_STATUS_LABEL[venue.status]}
          </ThemedText>
        </View>
      </View>
      <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
        {venue.address}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {venue.courtCount} sân con ·{' '}
        {venue.minPrice !== null ? `từ ${formatVND(venue.minPrice)}` : 'chưa có bảng giá'}
      </ThemedText>
      {footer}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { lineHeight: 38 },
  chips: { gap: Spacing.two },
  card: { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.one },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  badge: { borderRadius: 999, paddingHorizontal: Spacing.two, paddingVertical: 2 },
});
