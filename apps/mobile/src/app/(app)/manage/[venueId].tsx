import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useCreateCourt, useSetVenueStatus, useUpdateCourt } from '@/hooks/use-manage';
import { useTheme } from '@/hooks/use-theme';
import { useSports, useVenue } from '@/hooks/use-venues';
import { getErrorMessage } from '@/lib/api';
import { VENUE_STATUS_LABEL } from '@/lib/labels';
import { useAuth } from '@/stores/auth-store';

export default function ManageVenueScreen() {
  const { venueId, created } = useLocalSearchParams<{ venueId: string; created?: string }>();
  const theme = useTheme();
  const isAdmin = useAuth((s) => s.user?.role === 'admin');
  const venue = useVenue(venueId);
  const sports = useSports();
  const createCourt = useCreateCourt(venueId);
  const updateCourt = useUpdateCourt(venueId);
  const setStatus = useSetVenueStatus();

  const [courtName, setCourtName] = useState('');
  const [courtSport, setCourtSport] = useState<string>();
  const [adding, setAdding] = useState(false);

  if (!venue.data) {
    return (
      <Screen>
        <Button title="‹ Sân của tôi" variant="outline" onPress={() => router.replace('/manage')} />
        <StateView loading={venue.isLoading} error={venue.error} onRetry={() => void venue.refetch()} />
      </Screen>
    );
  }

  const v = venue.data;
  const sportOptions = v.sports.length ? v.sports : (sports.data ?? []);
  const error = createCourt.error || updateCourt.error || setStatus.error;

  async function addCourt() {
    const sportId = courtSport ?? sportOptions[0]?.id;
    if (!courtName.trim() || !sportId) return;
    await createCourt.mutateAsync({ name: courtName.trim(), sportId });
    setCourtName('');
    setAdding(false);
  }

  return (
    <Screen>
      <Button title="‹ Sân của tôi" variant="outline" onPress={() => router.replace('/manage')} />

      {created ? (
        <View style={[styles.banner, { backgroundColor: theme.primary }]}>
          <ThemedText type="smallBold" style={{ color: theme.primaryText }}>
            Đã đăng ký sân!
          </ThemedText>
          <ThemedText type="small" style={{ color: theme.primaryText }}>
            Bước tiếp theo: thêm sân con và cài bảng giá. Sân hiện cho khách khi admin duyệt.
          </ThemedText>
        </View>
      ) : null}

      <ThemedText type="subtitle" style={styles.title}>
        {v.name}
      </ThemedText>
      <ThemedText themeColor="textSecondary">{v.address}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {VENUE_STATUS_LABEL[v.status]} · Mở cửa {v.openTime}–{v.closeTime}
      </ThemedText>

      <View style={styles.actions}>
        <View style={styles.flex}>
          <Button title="Sửa thông tin" variant="outline" onPress={() => router.push({ pathname: '/manage/venue-form', params: { id: v.id } })} />
        </View>
        <View style={styles.flex}>
          <Button title="Xem như khách" variant="outline" onPress={() => router.push({ pathname: '/venues/[id]', params: { id: v.id } })} />
        </View>
      </View>
      {isAdmin ? (
        <Button
          title={v.status === 'active' ? 'Ẩn sân' : 'Duyệt sân'}
          variant={v.status === 'active' ? 'outline' : 'primary'}
          loading={setStatus.isPending}
          onPress={() => setStatus.mutate({ id: v.id, status: v.status === 'active' ? 'hidden' : 'active' })}
        />
      ) : null}

      <ThemedText type="smallBold" style={styles.section}>
        Sân con ({v.courts.length})
      </ThemedText>

      {v.courts.map((c) => (
        <View key={c.id} style={[styles.court, { borderColor: theme.border, backgroundColor: theme.backgroundElement }]}>
          <View style={styles.courtRow}>
            <ThemedText type="smallBold" style={styles.flex}>
              {c.name}
              {c.sport ? ` · ${c.sport.name}` : ''}
            </ThemedText>
            <ThemedText type="small" style={{ color: c.status === 'active' ? theme.primary : theme.danger }}>
              {c.status === 'active' ? 'Đang mở' : 'Bảo trì'}
            </ThemedText>
          </View>
          <View style={styles.actions}>
            <View style={styles.flex}>
              <Button
                title="Bảng giá"
                onPress={() => router.push({ pathname: '/manage/pricing/[courtId]', params: { courtId: c.id, venueId: v.id } })}
              />
            </View>
            <View style={styles.flex}>
              <Button
                title={c.status === 'active' ? 'Tạm khóa' : 'Mở lại'}
                variant="outline"
                loading={updateCourt.isPending && updateCourt.variables?.id === c.id}
                onPress={() => updateCourt.mutate({ id: c.id, status: c.status === 'active' ? 'maintenance' : 'active' })}
              />
            </View>
          </View>
        </View>
      ))}

      {adding ? (
        <View style={[styles.court, { borderColor: theme.primary }]}>
          <TextField label="Tên sân con" placeholder="Ví dụ: Sân 1" value={courtName} onChangeText={setCourtName} />
          <ThemedText type="small" themeColor="textSecondary">
            Môn
          </ThemedText>
          <View style={styles.wrap}>
            {sportOptions.map((s) => (
              <Chip
                key={s.id}
                label={s.name}
                selected={(courtSport ?? sportOptions[0]?.id) === s.id}
                onPress={() => setCourtSport(s.id)}
              />
            ))}
          </View>
          <Button title="Thêm sân con" loading={createCourt.isPending} disabled={!courtName.trim()} onPress={() => void addCourt().catch(() => {})} />
          <Button title="Hủy" variant="outline" onPress={() => setAdding(false)} />
        </View>
      ) : (
        <Button title="+ Thêm sân con" variant="outline" onPress={() => setAdding(true)} />
      )}

      {error ? <Text style={[styles.error, { color: theme.danger }]}>{getErrorMessage(error)}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.one },
  title: { lineHeight: 38 },
  section: { marginTop: Spacing.two },
  actions: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
  court: { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.two },
  courtRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  error: { fontSize: 14, textAlign: 'center' },
});
