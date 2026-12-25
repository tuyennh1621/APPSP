import { CreatePromotionSchema, describePromotion, type PromotionDto } from '@booking-sport/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useMyVenues } from '@/hooks/use-manage';
import { useCreatePromotion, useMyPromotions, useUpdatePromotion } from '@/hooks/use-promotions';
import { useTheme } from '@/hooks/use-theme';
import { getErrorMessage } from '@/lib/api';
import { validate } from '@/lib/form';
import { formatDateVN, vnToday } from '@/lib/format';
import { useAuth } from '@/stores/auth-store';

const STATE: Record<PromotionDto['state'], { label: string; tone: 'ok' | 'warn' | 'off' }> = {
  running: { label: 'Đang chạy', tone: 'ok' },
  scheduled: { label: 'Sắp chạy', tone: 'warn' },
  ended: { label: 'Đã kết thúc', tone: 'off' },
  exhausted: { label: 'Hết lượt', tone: 'off' },
  disabled: { label: 'Đã tắt', tone: 'off' },
};

const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export default function PromotionsScreen() {
  const theme = useTheme();
  const isAdmin = useAuth((s) => s.user?.role === 'admin');
  const promos = useMyPromotions();
  const venues = useMyVenues();
  const create = useCreatePromotion();
  const update = useUpdatePromotion();
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    code: '',
    name: '',
    type: 'percent' as 'percent' | 'fixed',
    value: '',
    maxDiscount: '',
    minOrder: '',
    venueId: '' as string,
    startsAt: vnToday(),
    endsAt: addDays(vnToday(), 30),
    usageLimit: '',
    perUserLimit: '1',
  });
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const num = (v: string) => (v.trim() ? Number(v.replace(/[^\d.]/g, '')) : undefined);
  const venueList = venues.data?.items ?? [];

  async function onCreate() {
    const { data, errors } = validate(CreatePromotionSchema, {
      code: form.code,
      name: form.name,
      type: form.type,
      value: num(form.value),
      maxDiscount: form.type === 'percent' ? num(form.maxDiscount) : undefined,
      minOrder: num(form.minOrder) ?? 0,
      venueId: form.venueId || (isAdmin ? undefined : venueList[0]?.id),
      startsAt: form.startsAt.trim(),
      endsAt: form.endsAt.trim(),
      usageLimit: num(form.usageLimit),
      perUserLimit: num(form.perUserLimit) ?? 1,
    });
    setErrors(errors);
    if (!data) return;
    await create.mutateAsync(data);
    setOpen(false);
    setForm((f) => ({ ...f, code: '', name: '', value: '', maxDiscount: '', minOrder: '', usageLimit: '' }));
  }

  return (
    <Screen>
      <Button title="‹ Quay lại" variant="outline" onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))} />
      <ThemedText type="subtitle" style={styles.title}>
        Mã khuyến mãi
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Khách nhập mã ở bước xác nhận đặt sân. Mã bị hủy lượt đặt sẽ được hoàn lại lượt dùng.
      </ThemedText>

      {!open ? (
        <Button title="+ Tạo mã mới" onPress={() => setOpen(true)} disabled={!isAdmin && !venueList.length} />
      ) : (
        <View style={[styles.card, { borderColor: theme.primary, borderWidth: 1.5 }]}>
          <TextField label="Mã" placeholder="VD: TET2027" autoCapitalize="characters" value={form.code} onChangeText={set('code')} error={errors.code} />
          <TextField label="Tên chương trình" placeholder="VD: Khai trương giảm 20%" value={form.name} onChangeText={set('name')} error={errors.name} />
          <View style={styles.wrap}>
            <Chip label="Giảm theo %" selected={form.type === 'percent'} onPress={() => set('type')('percent')} />
            <Chip label="Giảm số tiền" selected={form.type === 'fixed'} onPress={() => set('type')('fixed')} />
          </View>
          <View style={styles.row2}>
            <View style={styles.flex}>
              <TextField label={form.type === 'percent' ? 'Giảm (%)' : 'Giảm (đ)'} keyboardType="number-pad" value={form.value} onChangeText={set('value')} error={errors.value} />
            </View>
            {form.type === 'percent' ? (
              <View style={styles.flex}>
                <TextField label="Giảm tối đa (đ)" placeholder="Không giới hạn" keyboardType="number-pad" value={form.maxDiscount} onChangeText={set('maxDiscount')} />
              </View>
            ) : null}
          </View>
          <TextField label="Đơn tối thiểu (đ)" placeholder="0" keyboardType="number-pad" value={form.minOrder} onChangeText={set('minOrder')} />
          <View style={styles.row2}>
            <View style={styles.flex}>
              <TextField label="Từ ngày" placeholder="YYYY-MM-DD" value={form.startsAt} onChangeText={set('startsAt')} error={errors.startsAt} />
            </View>
            <View style={styles.flex}>
              <TextField label="Đến ngày" placeholder="YYYY-MM-DD" value={form.endsAt} onChangeText={set('endsAt')} error={errors.endsAt} />
            </View>
          </View>
          <View style={styles.row2}>
            <View style={styles.flex}>
              <TextField label="Tổng số lượt" placeholder="Không giới hạn" keyboardType="number-pad" value={form.usageLimit} onChangeText={set('usageLimit')} />
            </View>
            <View style={styles.flex}>
              <TextField label="Lượt / khách" keyboardType="number-pad" value={form.perUserLimit} onChangeText={set('perUserLimit')} />
            </View>
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            Áp dụng cho
          </ThemedText>
          <View style={styles.wrap}>
            {isAdmin ? <Chip label="Mọi sân" selected={!form.venueId} onPress={() => set('venueId')('')} /> : null}
            {venueList.map((v, i) => (
              <Chip
                key={v.id}
                label={v.name}
                selected={form.venueId ? form.venueId === v.id : !isAdmin && i === 0}
                onPress={() => set('venueId')(v.id)}
              />
            ))}
          </View>
          {create.error ? <Text style={[styles.error, { color: theme.danger }]}>{getErrorMessage(create.error)}</Text> : null}
          <Button title="Tạo mã" loading={create.isPending} onPress={() => void onCreate().catch(() => {})} />
          <Button title="Hủy" variant="outline" onPress={() => setOpen(false)} />
        </View>
      )}

      <StateView
        loading={promos.isLoading}
        error={promos.error || update.error}
        onRetry={() => void promos.refetch()}
        empty={!promos.isLoading && !promos.error && !promos.data?.length ? 'Chưa có mã khuyến mãi nào.' : undefined}
      />

      {promos.data?.map((p) => {
        const st = STATE[p.state];
        const color = st.tone === 'ok' ? theme.primary : st.tone === 'warn' ? '#D97706' : theme.textSecondary;
        return (
          <View key={p.id} style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <View style={styles.head}>
              <Text style={[styles.code, { color: theme.text, borderColor: theme.border }]}>{p.code}</Text>
              <ThemedText type="smallBold" style={{ color }}>
                {st.label}
              </ThemedText>
            </View>
            <ThemedText type="smallBold">{p.name}</ThemedText>
            <ThemedText type="small">{describePromotion(p)}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {formatDateVN(p.startsAt)} → {formatDateVN(p.endsAt)} · {p.venue ? p.venue.name : 'Mọi sân'}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Đã dùng {p.usedCount}
              {p.usageLimit ? `/${p.usageLimit}` : ''} lượt · tối đa {p.perUserLimit} lượt/khách
            </ThemedText>
            <Button
              title={p.active ? 'Tắt mã' : 'Bật lại'}
              variant="outline"
              loading={update.isPending && update.variables?.id === p.id}
              onPress={() => update.mutate({ id: p.id, active: !p.active })}
            />
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { lineHeight: 38 },
  card: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.two },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  code: { fontSize: 16, fontWeight: 800, letterSpacing: 1, borderWidth: 1, borderStyle: 'dashed', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  row2: { flexDirection: 'row', gap: Spacing.three },
  flex: { flex: 1 },
  error: { fontSize: 14, textAlign: 'center' },
});
