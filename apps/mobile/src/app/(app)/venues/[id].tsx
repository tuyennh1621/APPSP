import type { CourtDto } from '@booking-sport/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAvailability, useVenue } from '@/hooks/use-venues';
import { formatVND, nextDays } from '@/lib/format';

const DAYS = nextDays(7);

export default function VenueDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const venue = useVenue(id);
  const [date, setDate] = useState(DAYS[0].date);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!venue.data) {
    return (
      <Screen>
        <Button title="‹ Quay lại" variant="outline" onPress={back} />
        <StateView loading={venue.isLoading} error={venue.error} onRetry={() => void venue.refetch()} />
      </Screen>
    );
  }

  const v = venue.data;
  return (
    <Screen>
      <Button title="‹ Danh sách sân" variant="outline" onPress={back} />

      <View style={styles.block}>
        <ThemedText type="subtitle" style={styles.title}>
          {v.name}
        </ThemedText>
        <ThemedText themeColor="textSecondary">{v.address}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Mở cửa {v.openTime}–{v.closeTime}
          {v.phone ? ` · ${v.phone}` : ''}
        </ThemedText>
        {v.description ? <ThemedText type="small">{v.description}</ThemedText> : null}
      </View>

      <ThemedText type="smallBold">Chọn ngày</ThemedText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
        {DAYS.map((d) => (
          <Chip key={d.date} label={`${d.weekday} ${d.label}`} selected={d.date === date} onPress={() => setDate(d.date)} />
        ))}
      </ScrollView>

      {v.courts.length === 0 ? <StateView empty="Sân chưa có sân con nào." /> : null}
      {v.courts.map((c) => (
        <CourtSlots key={c.id} court={c} date={date} />
      ))}

      <View style={[styles.note, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="small" themeColor="textSecondary">
          Đặt sân và thanh toán sẽ có ở bản tiếp theo. Hiện bạn có thể xem giờ trống và giá từng khung.
        </ThemedText>
      </View>
    </Screen>
  );
}

function CourtSlots({ court, date }: { court: CourtDto; date: string }) {
  const theme = useTheme();
  const slots = useAvailability(court.id, date);
  const free = slots.data?.filter((s) => s.available).length ?? 0;

  return (
    <View style={[styles.court, { borderColor: theme.border }]}>
      <View style={styles.courtHeader}>
        <ThemedText type="smallBold">
          {court.name}
          {court.sport ? ` · ${court.sport.name}` : ''}
        </ThemedText>
        {slots.data ? (
          <ThemedText type="small" themeColor="textSecondary">
            {free}/{slots.data.length} khung trống
          </ThemedText>
        ) : null}
      </View>

      {slots.isLoading || slots.error ? (
        <StateView loading={slots.isLoading} error={slots.error} onRetry={() => void slots.refetch()} />
      ) : slots.data?.length ? (
        <View style={styles.grid}>
          {slots.data.map((s) => (
            <View
              key={s.slot}
              accessibilityLabel={`${s.slot} đến ${s.end}, ${formatVND(s.price)}, ${s.available ? 'còn trống' : 'đã kín'}`}
              style={[
                styles.slot,
                s.available
                  ? { borderColor: theme.primary, backgroundColor: theme.background }
                  : { borderColor: theme.border, backgroundColor: theme.backgroundSelected, opacity: 0.6 },
              ]}>
              <ThemedText type="smallBold" style={!s.available && styles.strike}>
                {s.slot}–{s.end}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {s.available ? formatVND(s.price) : 'Đã kín'}
              </ThemedText>
            </View>
          ))}
        </View>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          Ngày này sân không mở.
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.one },
  title: { lineHeight: 38 },
  days: { gap: Spacing.two },
  court: { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.three },
  courtHeader: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: Spacing.two },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  slot: {
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.one,
    width: '31.5%',
    alignItems: 'center',
  },
  strike: { textDecorationLine: 'line-through' },
  note: { borderRadius: Radius.md, padding: Spacing.three },
});
