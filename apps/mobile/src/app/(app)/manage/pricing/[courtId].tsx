import { PricingRulesSchema, type PricingRuleInput } from '@booking-sport/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { usePricing, useSavePricing } from '@/hooks/use-manage';
import { useTheme } from '@/hooks/use-theme';
import { useVenue } from '@/hooks/use-venues';
import { getErrorMessage } from '@/lib/api';
import { formatVND } from '@/lib/format';
import { WEEK_DAYS } from '@/lib/labels';

type Draft = { key: number; daysOfWeek: number[]; startTime: string; endTime: string; slotMinutes: 30 | 60 | 90 | 120; price: string };

const SLOT_OPTIONS = [30, 60, 90, 120] as const;
let nextKey = 1;

const fromRule = (r: PricingRuleInput): Draft => ({ key: nextKey++, ...r, price: String(r.price) });

/** Mẫu nhanh cho sân mới: ngày thường giá ngày/tối, cuối tuần một giá. */
function template(open: string, close: string): Draft[] {
  return [
    { key: nextKey++, daysOfWeek: [1, 2, 3, 4, 5], startTime: open, endTime: '17:00', slotMinutes: 60, price: '100000' },
    { key: nextKey++, daysOfWeek: [1, 2, 3, 4, 5], startTime: '17:00', endTime: close, slotMinutes: 60, price: '150000' },
    { key: nextKey++, daysOfWeek: [0, 6], startTime: open, endTime: close, slotMinutes: 60, price: '160000' },
  ];
}

export default function PricingScreen() {
  const { courtId, venueId } = useLocalSearchParams<{ courtId: string; venueId: string }>();
  const theme = useTheme();
  const venue = useVenue(venueId);
  const pricing = usePricing(courtId);
  const save = useSavePricing(courtId, venueId);
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [formError, setFormError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (pricing.data && drafts === null) setDrafts(pricing.data.map(fromRule));
  }, [pricing.data, drafts]);

  const back = () => router.replace({ pathname: '/manage/[venueId]', params: { venueId } });

  if (!venue.data || !drafts) {
    return (
      <Screen>
        <Button title="‹ Quay lại" variant="outline" onPress={back} />
        <StateView loading={venue.isLoading || pricing.isLoading} error={venue.error || pricing.error} />
      </Screen>
    );
  }

  const court = venue.data.courts.find((c) => c.id === courtId);
  const update = (key: number, patch: Partial<Draft>) => {
    setSaved(false);
    setDrafts((ds) => ds!.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  };

  async function onSave() {
    setFormError('');
    setSaved(false);
    const rules = drafts!.map((d) => ({
      daysOfWeek: d.daysOfWeek,
      startTime: d.startTime.trim(),
      endTime: d.endTime.trim(),
      slotMinutes: d.slotMinutes,
      price: Number(d.price.replace(/[^\d]/g, '')),
    }));
    const parsed = PricingRulesSchema.safeParse({ rules });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const idx = typeof issue.path[1] === 'number' ? issue.path[1] + 1 : null;
      setFormError(`${idx ? `Khung giá ${idx}: ` : ''}${issue.message}`);
      return;
    }
    await save.mutateAsync(parsed.data.rules);
    setSaved(true);
  }

  return (
    <Screen>
      <Button title="‹ Quay lại sân" variant="outline" onPress={back} />
      <ThemedText type="subtitle" style={styles.title}>
        Bảng giá
      </ThemedText>
      <ThemedText themeColor="textSecondary">
        {venue.data.name} · {court?.name}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Mỗi khung giá: chọn ngày, giờ bắt đầu–kết thúc, độ dài một lượt và giá mỗi lượt. Các khung không được chồng nhau trong
        cùng ngày và phải nằm trong giờ mở cửa {venue.data.openTime}–{venue.data.closeTime}.
      </ThemedText>

      {drafts.length === 0 ? (
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="small">Sân con này chưa có bảng giá nên khách chưa đặt được.</ThemedText>
          <Button
            title="Dùng mẫu: ngày thường / buổi tối / cuối tuần"
            onPress={() => setDrafts(template(venue.data!.openTime, venue.data!.closeTime))}
          />
        </View>
      ) : null}

      {drafts.map((d, i) => (
        <View key={d.key} style={[styles.card, { borderColor: theme.border, borderWidth: 1 }]}>
          <View style={styles.cardHeader}>
            <ThemedText type="smallBold">Khung giá {i + 1}</ThemedText>
            <Pressable onPress={() => setDrafts((ds) => ds!.filter((x) => x.key !== d.key))} hitSlop={8} accessibilityRole="button">
              <Text style={{ color: theme.danger, fontWeight: 600 }}>Xóa</Text>
            </Pressable>
          </View>
          <View style={styles.wrap}>
            {WEEK_DAYS.map((wd) => {
              const on = d.daysOfWeek.includes(wd.value);
              return (
                <Chip
                  key={wd.value}
                  label={wd.label}
                  selected={on}
                  onPress={() =>
                    update(d.key, {
                      daysOfWeek: on ? d.daysOfWeek.filter((x) => x !== wd.value) : [...d.daysOfWeek, wd.value],
                    })
                  }
                />
              );
            })}
          </View>
          <View style={styles.row2}>
            <View style={styles.flex}>
              <TextField label="Từ" placeholder="17:00" value={d.startTime} onChangeText={(t) => update(d.key, { startTime: t })} />
            </View>
            <View style={styles.flex}>
              <TextField label="Đến" placeholder="22:00" value={d.endTime} onChangeText={(t) => update(d.key, { endTime: t })} />
            </View>
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            Mỗi lượt
          </ThemedText>
          <View style={styles.wrap}>
            {SLOT_OPTIONS.map((m) => (
              <Chip key={m} label={`${m} phút`} selected={d.slotMinutes === m} onPress={() => update(d.key, { slotMinutes: m })} />
            ))}
          </View>
          <TextField
            label="Giá mỗi lượt (đ)"
            placeholder="150000"
            keyboardType="number-pad"
            value={d.price}
            onChangeText={(t) => update(d.key, { price: t.replace(/[^\d]/g, '') })}
          />
          {d.price ? (
            <ThemedText type="small" themeColor="textSecondary">
              = {formatVND(Number(d.price))} / {d.slotMinutes} phút
            </ThemedText>
          ) : null}
        </View>
      ))}

      <Button
        title="+ Thêm khung giá"
        variant="outline"
        onPress={() => {
          const last = drafts[drafts.length - 1];
          setDrafts([
            ...drafts,
            {
              key: nextKey++,
              daysOfWeek: [1, 2, 3, 4, 5],
              startTime: last?.endTime ?? venue.data!.openTime,
              endTime: venue.data!.closeTime,
              slotMinutes: last?.slotMinutes ?? 60,
              price: last?.price ?? '',
            },
          ]);
        }}
      />

      {formError ? <Text style={[styles.msg, { color: theme.danger }]}>{formError}</Text> : null}
      {save.error ? <Text style={[styles.msg, { color: theme.danger }]}>{getErrorMessage(save.error)}</Text> : null}
      {saved ? <Text style={[styles.msg, { color: theme.primary }]}>Đã lưu bảng giá. Khách thấy giá mới ngay.</Text> : null}

      <Button title="Lưu bảng giá" loading={save.isPending} onPress={() => void onSave().catch(() => {})} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { lineHeight: 38 },
  card: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.two },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  row2: { flexDirection: 'row', gap: Spacing.three },
  flex: { flex: 1 },
  msg: { fontSize: 14, textAlign: 'center' },
});
