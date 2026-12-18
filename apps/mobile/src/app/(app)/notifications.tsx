import type { NotificationDto } from '@booking-sport/shared';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useMarkRead, useNotifications } from '@/hooks/use-notifications';
import { useTheme } from '@/hooks/use-theme';

const ICON: Record<NotificationDto['type'], string> = {
  booking_created: '📅',
  booking_confirmed: '✅',
  booking_cancelled: '❌',
  venue_approved: '🏟️',
  review_created: '⭐',
};

function timeAgo(iso: string) {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (min < 1) return 'Vừa xong';
  if (min < 60) return `${min} phút trước`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} giờ trước`;
  return new Date(iso).toLocaleDateString('vi-VN');
}

/** Mở màn hình liên quan tới thông báo. */
function openNotificationTarget(data: { bookingId?: string; venueId?: string }, type?: NotificationDto['type']) {
  if (data.bookingId) router.push({ pathname: '/bookings/[id]', params: { id: data.bookingId } });
  else if (data.venueId && type === 'venue_approved') router.push({ pathname: '/manage/[venueId]', params: { venueId: data.venueId } });
  else if (data.venueId) router.push({ pathname: '/venues/[id]', params: { id: data.venueId } });
}

export default function NotificationsScreen() {
  const theme = useTheme();
  const list = useNotifications();
  const markRead = useMarkRead();
  const items = list.data?.items ?? [];

  return (
    <Screen>
      <Button title="‹ Trang chủ" variant="outline" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <View style={styles.header}>
        <ThemedText type="subtitle" style={styles.title}>
          Thông báo
        </ThemedText>
        {list.data?.unread ? (
          <Pressable onPress={() => markRead.mutate(undefined)} accessibilityRole="button" hitSlop={8}>
            <ThemedText type="smallBold" style={{ color: theme.primary }}>
              Đọc tất cả
            </ThemedText>
          </Pressable>
        ) : null}
      </View>

      <StateView
        loading={list.isLoading}
        error={list.error}
        onRetry={() => void list.refetch()}
        empty={!list.isLoading && !list.error && !items.length ? 'Chưa có thông báo nào.' : undefined}
      />

      {items.map((n) => (
        <Pressable
          key={n.id}
          accessibilityRole="button"
          onPress={() => {
            if (!n.read) markRead.mutate([n.id]);
            openNotificationTarget(n.data, n.type);
          }}
          style={({ pressed }) => [
            styles.item,
            {
              backgroundColor: n.read ? theme.background : theme.backgroundElement,
              borderColor: n.read ? theme.border : theme.primary,
            },
            pressed && { opacity: 0.85 },
          ]}>
          <ThemedText style={styles.icon}>{ICON[n.type] ?? '🔔'}</ThemedText>
          <View style={styles.body}>
            <ThemedText type="smallBold">{n.title}</ThemedText>
            <ThemedText type="small">{n.body}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {timeAgo(n.createdAt)}
            </ThemedText>
          </View>
          {!n.read ? <View style={[styles.dot, { backgroundColor: theme.primary }]} /> : null}
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { lineHeight: 38 },
  item: { flexDirection: 'row', gap: Spacing.three, borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.three, alignItems: 'flex-start' },
  icon: { fontSize: 22 },
  body: { flex: 1, gap: 2 },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 6 },
});
