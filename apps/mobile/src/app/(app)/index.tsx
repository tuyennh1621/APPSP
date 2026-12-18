import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Chip } from '@/components/chip';
import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { ThemedText } from '@/components/themed-text';
import { VenueCard } from '@/components/venue-card';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSports, useVenues } from '@/hooks/use-venues';
import { useAuth } from '@/stores/auth-store';

export default function VenueListScreen() {
  const theme = useTheme();
  const user = useAuth((s) => s.user);
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [sportId, setSportId] = useState<string>();

  // Chờ người dùng ngừng gõ 400ms rồi mới tìm
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  const sports = useSports();
  const venues = useVenues({ q, sportId });
  const items = venues.data?.items ?? [];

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
        <Chip label="Tất cả" selected={!sportId} onPress={() => setSportId(undefined)} />
        {sports.data?.map((s) => (
          <Chip
            key={s.id}
            label={s.name}
            selected={sportId === s.id}
            onPress={() => setSportId(sportId === s.id ? undefined : s.id)}
          />
        ))}
      </ScrollView>

      <StateView
        loading={venues.isLoading}
        error={venues.error}
        onRetry={() => void venues.refetch()}
        empty={!venues.isLoading && !venues.error && !items.length ? 'Chưa có sân phù hợp.' : undefined}
      />

      {items.map((v) => (
        <VenueCard key={v.id} venue={v} />
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  title: { lineHeight: 38 },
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
});
