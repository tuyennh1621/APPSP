import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Chip } from '@/components/chip';
import { OsmMap } from '@/components/osm-map';
import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { ThemedText } from '@/components/themed-text';
import { VenueCard } from '@/components/venue-card';
import { Radius, Spacing } from '@/constants/theme';
import { useUnreadCount } from '@/hooks/use-notifications';
import { useTheme } from '@/hooks/use-theme';
import { useSports, useVenues } from '@/hooks/use-venues';
import { formatDistance } from '@/lib/format';
import { getCurrentCoords } from '@/lib/location';
import { useAuth } from '@/stores/auth-store';

export default function VenueListScreen() {
  const theme = useTheme();
  const user = useAuth((s) => s.user);
  const unread = useUnreadCount();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [sportId, setSportId] = useState<string>();
  const [view, setView] = useState<'list' | 'map'>('list');
  const [near, setNear] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');

  // Chờ người dùng ngừng gõ 400ms rồi mới tìm
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  const sports = useSports();
  const venues = useVenues({ q, sportId, lat: near?.lat, lng: near?.lng });
  const items = venues.data?.items ?? [];

  async function toggleNear() {
    setLocError('');
    if (near) return setNear(null);
    setLocating(true);
    try {
      const coords = await getCurrentCoords();
      if (coords) setNear(coords);
      else setLocError('Bạn chưa cho phép truy cập vị trí.');
    } catch {
      setLocError('Không lấy được vị trí của bạn.');
    } finally {
      setLocating(false);
    }
  }

  return (
    <Screen>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <ThemedText type="small" themeColor="textSecondary">
            Xin chào, {user?.name}
          </ThemedText>
          <ThemedText type="subtitle" style={styles.title}>
            Tìm sân
          </ThemedText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Thông báo${unread.data ? `, ${unread.data} chưa đọc` : ''}`}
          onPress={() => router.push('/notifications')}
          style={[styles.icon, { borderColor: theme.border }]}>
          <Text style={styles.bell}>🔔</Text>
          {unread.data ? (
            <View style={[styles.badge, { backgroundColor: theme.danger }]}>
              <Text style={styles.badgeText}>{unread.data > 9 ? '9+' : unread.data}</Text>
            </View>
          ) : null}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/bookings')}
          style={[styles.pill, { borderColor: theme.border }]}>
          <ThemedText type="smallBold">Lịch đặt</ThemedText>
        </Pressable>
        <Pressable
          accessibilityLabel="Tài khoản"
          onPress={() => router.push('/profile')}
          style={[styles.avatar, { backgroundColor: theme.primary }]}>
          <ThemedText style={{ color: theme.primaryText, fontWeight: 700 }}>
            {user?.name?.trim()[0]?.toUpperCase() ?? '?'}
          </ThemedText>
        </Pressable>
      </View>

      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Tên sân hoặc địa chỉ…"
        placeholderTextColor={theme.textSecondary}
        returnKeyType="search"
        style={[
          styles.search,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border, color: theme.text },
        ]}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label={locating ? 'Đang định vị…' : near ? '📍 Gần tôi ✕' : '📍 Gần tôi'} selected={!!near} onPress={() => void toggleNear()} />
        <Chip label="Tất cả môn" selected={!sportId} onPress={() => setSportId(undefined)} />
        {sports.data?.map((s) => (
          <Chip
            key={s.id}
            label={s.name}
            selected={sportId === s.id}
            onPress={() => setSportId(sportId === s.id ? undefined : s.id)}
          />
        ))}
      </ScrollView>

      <View style={styles.viewToggle}>
        <Chip label="Danh sách" selected={view === 'list'} onPress={() => setView('list')} />
        <Chip label="Bản đồ" selected={view === 'map'} onPress={() => setView('map')} />
        {near ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.nearNote}>
            Sân trong bán kính 50 km, gần nhất trước
          </ThemedText>
        ) : null}
      </View>
      {locError ? <Text style={{ color: theme.danger }}>{locError}</Text> : null}

      <StateView
        loading={venues.isLoading}
        error={venues.error}
        onRetry={() => void venues.refetch()}
        empty={!venues.isLoading && !venues.error && !items.length ? 'Chưa có sân phù hợp.' : undefined}
      />

      {view === 'map' && items.length ? (
        <OsmMap
          height={420}
          user={near}
          markers={items.map((v) => ({
            id: v.id,
            lat: v.lat,
            lng: v.lng,
            title: v.name,
            subtitle: v.distanceM !== undefined ? formatDistance(v.distanceM) : v.address,
          }))}
          onSelect={(id) => router.push({ pathname: '/venues/[id]', params: { id } })}
        />
      ) : null}

      {items.map((v, i) => (
        <VenueCard key={v.id} venue={v} index={view === 'map' ? i : undefined} />
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  title: { lineHeight: 38 },
  icon: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  bell: { fontSize: 18 },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: 700 },
  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  search: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.three,
    minHeight: 46,
    fontSize: 16,
    outlineStyle: 'none',
  } as object,
  chips: { gap: Spacing.two },
  viewToggle: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, flexWrap: 'wrap' },
  nearNote: { flexShrink: 1 },
});
