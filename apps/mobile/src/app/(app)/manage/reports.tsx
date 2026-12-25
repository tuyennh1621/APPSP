import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useMyVenues } from '@/hooks/use-manage';
import { useRevenueReport } from '@/hooks/use-promotions';
import { useTheme } from '@/hooks/use-theme';
import { formatVND, vnToday } from '@/lib/format';

const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const pct = (x: number) => `${Math.round(x * 100)}%`;
const short = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace('.', ',')}tr` : n >= 1000 ? `${Math.round(n / 1000)}k` : `${n}`);

const RANGES = [
  { key: '7', label: '7 ngày', get: (t: string) => ({ from: addDays(t, -6), to: t }) },
  { key: '30', label: '30 ngày', get: (t: string) => ({ from: addDays(t, -29), to: t }) },
  { key: 'month', label: 'Tháng này', get: (t: string) => ({ from: `${t.slice(0, 8)}01`, to: t }) },
  { key: 'next7', label: '7 ngày tới', get: (t: string) => ({ from: t, to: addDays(t, 6) }) },
] as const;

export default function ReportsScreen() {
  const theme = useTheme();
  const today = vnToday();
  const [range, setRange] = useState<(typeof RANGES)[number]['key']>('30');
  const [venueId, setVenueId] = useState<string>();
  const venues = useMyVenues('active');
  const params = useMemo(() => ({ ...RANGES.find((r) => r.key === range)!.get(today), venueId }), [range, today, venueId]);
  const report = useRevenueReport(params);
  const r = report.data;

  return (
    <Screen>
      <Button title="‹ Quay lại" variant="outline" onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))} />
      <ThemedText type="subtitle" style={styles.title}>
        Báo cáo doanh thu
      </ThemedText>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {RANGES.map((x) => (
          <Chip key={x.key} label={x.label} selected={range === x.key} onPress={() => setRange(x.key)} />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label="Tất cả sân" selected={!venueId} onPress={() => setVenueId(undefined)} />
        {venues.data?.items.map((v) => (
          <Chip key={v.id} label={v.name} selected={venueId === v.id} onPress={() => setVenueId(v.id)} />
        ))}
      </ScrollView>

      {!r ? (
        <StateView loading={report.isLoading} error={report.error} onRetry={() => void report.refetch()} />
      ) : (
        <>
          <View style={[styles.hero, { backgroundColor: theme.primary }]}>
            <ThemedText type="small" style={{ color: theme.primaryText }}>
              Doanh thu đã xác nhận
            </ThemedText>
            <ThemedText style={[styles.heroValue, { color: theme.primaryText }]}>{formatVND(r.totals.revenue)}</ThemedText>
            <ThemedText type="small" style={{ color: theme.primaryText }}>
              + {formatVND(r.totals.pendingRevenue)} đang chờ xác nhận
              {r.totals.discount ? ` · đã giảm ${formatVND(r.totals.discount)}` : ''}
            </ThemedText>
          </View>

          <View style={styles.tiles}>
            <Tile label="Lượt đặt" value={`${r.totals.confirmed}`} hint={`${r.totals.pending} chờ · ${r.totals.cancelled} hủy`} />
            <Tile label="Giờ đã bán" value={String(r.totals.hoursBooked).replace('.', ',')} hint="giờ" />
            <Tile label="Lấp đầy" value={pct(r.totals.occupancy)} hint="khung đã bán / khung mở" />
            <Tile label="Tỉ lệ hủy" value={pct(r.totals.cancelRate)} hint={`${r.totals.bookings} lượt`} />
          </View>

          <Section title="Doanh thu theo ngày">
            <BarChart
              data={r.byDay.map((d) => ({ label: d.date.slice(8, 10), value: d.revenue, full: `${d.date.slice(8, 10)}/${d.date.slice(5, 7)}` }))}
              format={short}
              peakText={(d) => `Cao nhất: ${formatVND(d.value)} ngày ${d.full}`}
            />
          </Section>

          <Section title="Giờ được đặt nhiều">
            <BarChart
              data={r.byHour.map((n, h) => ({ label: `${h}`, value: n, full: `${h}:00` })).filter((_, h) => h >= 5 && h <= 23)}
              format={(n) => `${n}`}
              peakText={(d) => `Đông nhất: ${d.full} (${d.value} lượt)`}
            />
          </Section>

          {!venueId && r.byVenue.length > 1 ? (
            <Section title="Theo sân">
              {r.byVenue.map((v) => (
                <Row key={v.venueId} left={v.name} right={formatVND(v.revenue)} sub={`${v.bookings} lượt · lấp đầy ${pct(v.occupancy)}`} />
              ))}
            </Section>
          ) : null}

          <Section title="Sân con doanh thu cao">
            {r.byCourt.length ? (
              r.byCourt.map((c) => <Row key={c.courtId} left={`${c.name}`} right={formatVND(c.revenue)} sub={`${c.venueName} · ${c.bookings} lượt`} />)
            ) : (
              <ThemedText type="small" themeColor="textSecondary">
                Chưa có lượt đặt đã xác nhận trong kỳ này.
              </ThemedText>
            )}
          </Section>
        </>
      )}
    </Screen>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText style={styles.tileValue}>{value}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
        {hint}
      </ThemedText>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.section, { borderColor: theme.border }]}>
      <ThemedText type="smallBold">{title}</ThemedText>
      {children}
    </View>
  );
}

function Row({ left, right, sub }: { left: string; right: string; sub?: string }) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <ThemedText type="smallBold">{left}</ThemedText>
        {sub ? (
          <ThemedText type="small" themeColor="textSecondary">
            {sub}
          </ThemedText>
        ) : null}
      </View>
      <ThemedText type="smallBold">{right}</ThemedText>
    </View>
  );
}

type Bar = { label: string; value: number; full: string };

/** Biểu đồ cột đơn giản: cột cao nhất tô đậm và ghi chú phía trên, mọi cột có nhãn bên dưới. */
function BarChart({ data, format, peakText }: { data: Bar[]; format: (n: number) => string; peakText: (d: Bar) => string }) {
  const theme = useTheme();
  const max = Math.max(1, ...data.map((d) => d.value));
  const peak = data.findIndex((d) => d.value === max && max > 0);
  const step = data.length > 16 ? Math.ceil(data.length / 10) : 1;
  return (
    <View>
      <ThemedText type="small" themeColor="textSecondary">
        {peak >= 0 ? peakText(data[peak]) : 'Chưa có dữ liệu trong kỳ này'}
      </ThemedText>
      <View style={styles.chart}>
        {data.map((d, i) => (
          <View key={i} style={styles.barCol} accessibilityLabel={`${d.full}: ${format(d.value)}`}>
            <View
              style={[
                styles.bar,
                { height: `${Math.max(d.value ? 4 : 0, (d.value / max) * 100)}%`, backgroundColor: i === peak ? theme.primary : '#86EFAC' },
              ]}
            />
          </View>
        ))}
      </View>
      <View style={styles.axis}>
        {data.map((d, i) => (
          <ThemedText key={i} type="small" themeColor="textSecondary" style={styles.axisLabel}>
            {i % step === 0 ? d.label : ''}
          </ThemedText>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { lineHeight: 38 },
  chips: { gap: Spacing.two },
  hero: { borderRadius: Radius.lg, padding: Spacing.three, gap: 2 },
  heroValue: { fontSize: 32, fontWeight: 800, lineHeight: 40 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  tile: { width: '48.5%', borderRadius: Radius.md, padding: Spacing.three, gap: 2 },
  tileValue: { fontSize: 22, fontWeight: 700, lineHeight: 28 },
  section: { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  chart: { flexDirection: 'row', alignItems: 'flex-end', height: 130, gap: 2, marginTop: Spacing.two },
  barCol: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '80%', borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  axis: { flexDirection: 'row', gap: 2, marginTop: 4 },
  axisLabel: { flex: 1, fontSize: 10, textAlign: 'center' },
});
