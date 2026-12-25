import type { AvailabilitySlot, CourtDto } from '@booking-sport/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { OsmMap } from '@/components/osm-map';
import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { Stars } from '@/components/stars';
import { ThemedText } from '@/components/themed-text';
import { VenueReviews } from '@/components/venue-reviews';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAvailability, useVenue } from '@/hooks/use-venues';
import { formatVND, nextDays } from '@/lib/format';
import { watchCourts } from '@/lib/socket';
import { thumb } from '@/lib/upload';

const DAYS = nextDays(7);

type Selection = { courtId: string; slots: AvailabilitySlot[] } | null;

/**
 * Chọn slot: bấm để thêm/bỏ. Chỉ chọn trong một sân con và các slot phải liền nhau;
 * bấm một slot không liền kề thì bắt đầu lựa chọn mới từ slot đó.
 */
function toggleSlot(sel: Selection, courtId: string, slot: AvailabilitySlot): Selection {
  if (!sel || sel.courtId !== courtId) return { courtId, slots: [slot] };
  const slots = sel.slots;
  const idx = slots.findIndex((s) => s.slot === slot.slot);
  if (idx >= 0) {
    // Bỏ slot đầu thì giữ phần còn lại; bỏ slot ở giữa/cuối thì cắt về phần trước nó
    if (idx === 0) return slots.length > 1 ? { courtId, slots: slots.slice(1) } : null;
    return { courtId, slots: slots.slice(0, idx) };
  }
  const first = slots[0];
  const last = slots[slots.length - 1];
  if (slot.end === first.slot) return { courtId, slots: [slot, ...slots] };
  if (slot.slot === last.end) return { courtId, slots: [...slots, slot] };
  return { courtId, slots: [slot] };
}

export default function VenueDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const venue = useVenue(id);
  const [date, setDate] = useState(DAYS[0].date);
  const [selection, setSelection] = useState<Selection>(null);

  const qc = useQueryClient();
  const courtIds = venue.data?.courts.map((c) => c.id).join(',') ?? '';

  // Cập nhật lịch trống ngay khi có người khác đặt/hủy (Socket.IO)
  useEffect(() => {
    if (!courtIds) return;
    return watchCourts(courtIds.split(','), date, (courtId) => {
      void qc.invalidateQueries({ queryKey: ['availability', courtId, date] });
    });
  }, [courtIds, date, qc]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const total = useMemo(() => selection?.slots.reduce((sum, s) => sum + s.price, 0) ?? 0, [selection]);

  if (!venue.data) {
    return (
      <Screen>
        <Button title="‹ Quay lại" variant="outline" onPress={back} />
        <StateView loading={venue.isLoading} error={venue.error} onRetry={() => void venue.refetch()} />
      </Screen>
    );
  }

  const v = venue.data;
  const court = v.courts.find((c) => c.id === selection?.courtId);
  const day = DAYS.find((d) => d.date === date);

  return (
    <Screen>
      <Button title="‹ Danh sách sân" variant="outline" onPress={back} />

      {v.images.length ? (
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gallery}>
          {v.images.map((url, i) => (
            <Image key={url} source={{ uri: thumb(url, 900) }} style={styles.photo} accessibilityLabel={`Ảnh ${i + 1} của ${v.name}`} />
          ))}
        </ScrollView>
      ) : null}

      <View style={styles.block}>
        <ThemedText type="subtitle" style={styles.title}>
          {v.name}
        </ThemedText>
        {v.ratingCount ? (
          <View style={styles.ratingRow}>
            <Stars value={v.ratingAvg} />
            <ThemedText type="small" themeColor="textSecondary">
              {v.ratingAvg.toFixed(1).replace('.', ',')} · {v.ratingCount} đánh giá
            </ThemedText>
          </View>
        ) : null}
        <ThemedText themeColor="textSecondary">{v.address}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Mở cửa {v.openTime}–{v.closeTime}
          {v.phone ? ` · ${v.phone}` : ''}
        </ThemedText>
        {v.description ? <ThemedText type="small">{v.description}</ThemedText> : null}
      </View>

      <OsmMap height={180} zoom={16} markers={[{ id: v.id, lat: v.lat, lng: v.lng, title: v.name, subtitle: v.address }]} />
      <Button
        title="Chỉ đường (Google Maps)"
        variant="outline"
        onPress={() => void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${v.lat},${v.lng}`)}
      />

      <ThemedText type="smallBold">Chọn ngày</ThemedText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
        {DAYS.map((d) => (
          <Chip
            key={d.date}
            label={`${d.weekday} ${d.label}`}
            selected={d.date === date}
            onPress={() => {
              setDate(d.date);
              setSelection(null);
            }}
          />
        ))}
      </ScrollView>

      <ThemedText type="small" themeColor="textSecondary">
        Bấm vào giờ trống để chọn. Muốn chơi nhiều giờ thì chọn các khung liền nhau.
      </ThemedText>

      {v.courts.length === 0 ? <StateView empty="Sân chưa có sân con nào." /> : null}
      {v.courts.map((c) => (
        <CourtSlots
          key={c.id}
          court={c}
          date={date}
          selected={selection?.courtId === c.id ? selection.slots.map((s) => s.slot) : []}
          onToggle={(slot) => setSelection((sel) => toggleSlot(sel, c.id, slot))}
        />
      ))}

      {selection && court ? (
        <View style={[styles.summary, { backgroundColor: theme.backgroundElement, borderColor: theme.primary }]}>
          <ThemedText type="smallBold">
            {court.name} · {selection.slots[0].slot}–{selection.slots[selection.slots.length - 1].end}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {day?.weekday} {day?.label} · {selection.slots.length} khung · Tổng {formatVND(total)}
          </ThemedText>
          <Button
            title="Tiếp tục đặt sân"
            onPress={() =>
              router.push({
                pathname: '/booking/new',
                params: {
                  venueId: v.id,
                  courtId: selection.courtId,
                  date,
                  slots: selection.slots.map((s) => s.slot).join(','),
                },
              })
            }
          />
        </View>
      ) : null}

      <VenueReviews venueId={v.id} />
    </Screen>
  );
}

function CourtSlots({
  court,
  date,
  selected,
  onToggle,
}: {
  court: CourtDto;
  date: string;
  selected: string[];
  onToggle: (slot: AvailabilitySlot) => void;
}) {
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
          {slots.data.map((s) => {
            const isSelected = selected.includes(s.slot);
            return (
              <Pressable
                key={s.slot}
                disabled={!s.available}
                onPress={() => onToggle(s)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected, disabled: !s.available }}
                accessibilityLabel={`${s.slot} đến ${s.end}, ${formatVND(s.price)}, ${s.available ? 'còn trống' : 'đã kín'}`}
                style={[
                  styles.slot,
                  isSelected
                    ? { borderColor: theme.primary, backgroundColor: theme.primary }
                    : s.available
                      ? { borderColor: theme.primary, backgroundColor: theme.background }
                      : { borderColor: theme.border, backgroundColor: theme.backgroundSelected, opacity: 0.6 },
                ]}>
                <ThemedText
                  type="smallBold"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[styles.slotTime, !s.available && styles.strike, isSelected && { color: theme.primaryText }]}>
                  {s.slot}–{s.end}
                </ThemedText>
                <ThemedText
                  type="small"
                  themeColor="textSecondary"
                  style={isSelected ? { color: theme.primaryText } : undefined}>
                  {s.available ? formatVND(s.price) : 'Đã kín'}
                </ThemedText>
              </Pressable>
            );
          })}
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
  gallery: { gap: Spacing.two },
  photo: { width: 320, aspectRatio: 16 / 9, borderRadius: Radius.lg },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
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
  slotTime: { fontSize: 13, letterSpacing: -0.2 },
  strike: { textDecorationLine: 'line-through' },
  summary: { borderWidth: 2, borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.two },
});
