import { PAYMENT_METHOD_LABEL } from '@booking-sport/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useCreateBooking } from '@/hooks/use-bookings';
import { usePreviewPromotion } from '@/hooks/use-promotions';
import { useTheme } from '@/hooks/use-theme';
import { useAvailability, useVenue } from '@/hooks/use-venues';
import { getErrorMessage } from '@/lib/api';
import { formatDateVN, formatVND } from '@/lib/format';

export default function NewBookingScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ venueId: string; courtId: string; date: string; slots: string }>();
  const slotKeys = (params.slots ?? '').split(',').filter(Boolean);
  const venue = useVenue(params.venueId);
  const availability = useAvailability(params.courtId, params.date);
  const create = useCreateBooking();
  const [note, setNote] = useState('');
  const [code, setCode] = useState('');
  const preview = usePreviewPromotion();
  const applied = preview.data && preview.variables?.code === code.trim().toUpperCase() ? preview.data : null;

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!venue.data || !availability.data) {
    return (
      <Screen>
        <Button title="‹ Quay lại" variant="outline" onPress={back} />
        <StateView
          loading={venue.isLoading || availability.isLoading}
          error={venue.error || availability.error}
          onRetry={() => {
            void venue.refetch();
            void availability.refetch();
          }}
        />
      </Screen>
    );
  }

  const court = venue.data.courts.find((c) => c.id === params.courtId);
  const chosen = availability.data.filter((s) => slotKeys.includes(s.slot));
  const unavailable = chosen.filter((s) => !s.available);
  const total = chosen.reduce((sum, s) => sum + s.price, 0);
  const payable = applied ? applied.finalPrice : total;
  const conflict = create.error && getErrorMessage(create.error).includes('vừa có người đặt');

  async function onSubmit() {
    const booking = await create.mutateAsync({
      courtId: params.courtId,
      date: params.date,
      slots: slotKeys,
      paymentMethod: 'pay_at_venue',
      note: note.trim() || undefined,
      promotionCode: applied?.code,
    });
    router.replace({ pathname: '/bookings/[id]', params: { id: booking.id, created: '1' } });
  }

  return (
    <Screen>
      <Button title="‹ Chọn lại giờ" variant="outline" onPress={back} />
      <ThemedText type="subtitle" style={styles.title}>
        Xác nhận đặt sân
      </ThemedText>

      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="smallBold">{venue.data.name}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {venue.data.address}
        </ThemedText>
        <View style={[styles.divider, { backgroundColor: theme.border }]} />
        <Row label="Sân" value={`${court?.name ?? ''}${court?.sport ? ` · ${court.sport.name}` : ''}`} />
        <Row label="Ngày" value={formatDateVN(params.date)} />
        {chosen.map((s) => (
          <Row key={s.slot} label={`${s.slot}–${s.end}`} value={formatVND(s.price)} />
        ))}
        <View style={[styles.divider, { backgroundColor: theme.border }]} />
        {applied ? (
          <>
            <Row label="Tạm tính" value={formatVND(total)} />
            <Row label={`Mã ${applied.code}`} value={`−${formatVND(applied.discount)}`} />
          </>
        ) : null}
        <Row label="Tổng tiền" value={formatVND(payable)} bold />
      </View>

      <ThemedText type="smallBold">Mã khuyến mãi</ThemedText>
      <View style={styles.promoRow}>
        <View style={{ flex: 1 }}>
          <TextField
            label=""
            placeholder="Nhập mã (nếu có)"
            autoCapitalize="characters"
            value={code}
            onChangeText={(t) => {
              setCode(t);
              preview.reset();
            }}
          />
        </View>
        <Button
          title={applied ? 'Đã áp dụng' : 'Áp dụng'}
          variant="outline"
          loading={preview.isPending}
          disabled={!code.trim() || !!applied}
          onPress={() =>
            preview.mutate({ code: code.trim().toUpperCase(), courtId: params.courtId, date: params.date, slots: slotKeys })
          }
        />
      </View>
      {applied ? (
        <Text style={[styles.ok, { color: theme.primary }]}>
          {applied.name}: giảm {formatVND(applied.discount)}
        </Text>
      ) : null}
      {preview.error ? <Text style={[styles.error, { color: theme.danger }]}>{getErrorMessage(preview.error)}</Text> : null}

      <ThemedText type="smallBold">Thanh toán</ThemedText>
      <View style={[styles.option, { borderColor: theme.primary }]}>
        <ThemedText type="smallBold">● {PAYMENT_METHOD_LABEL.pay_at_venue}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Chủ sân sẽ xác nhận lượt đặt. Bạn thanh toán khi tới sân.
        </ThemedText>
      </View>
      <View style={[styles.option, { borderColor: theme.border, opacity: 0.5 }]}>
        <ThemedText type="smallBold">○ {PAYMENT_METHOD_LABEL.online}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Sắp có
        </ThemedText>
      </View>

      <TextField
        label="Ghi chú cho chủ sân (không bắt buộc)"
        placeholder="Ví dụ: cần thuê thêm bóng"
        value={note}
        onChangeText={setNote}
        maxLength={300}
      />

      {unavailable.length ? (
        <Text style={[styles.error, { color: theme.danger }]}>
          Khung {unavailable.map((s) => s.slot).join(', ')} vừa có người đặt. Vui lòng chọn lại giờ.
        </Text>
      ) : null}
      {create.error ? (
        <Text style={[styles.error, { color: theme.danger }]}>{getErrorMessage(create.error)}</Text>
      ) : null}

      {conflict || unavailable.length ? (
        <Button title="Chọn lại giờ" onPress={back} />
      ) : (
        <Button title={`Đặt sân · ${formatVND(payable)}`} loading={create.isPending} disabled={!chosen.length} onPress={() => void onSubmit().catch(() => {})} />
      )}
    </Screen>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.row}>
      <ThemedText type={bold ? 'smallBold' : 'small'} themeColor={bold ? undefined : 'textSecondary'}>
        {label}
      </ThemedText>
      <ThemedText type="smallBold">{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { lineHeight: 38 },
  card: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.two },
  divider: { height: 1, marginVertical: Spacing.one },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.three },
  option: { borderWidth: 1.5, borderRadius: Radius.md, padding: Spacing.three, gap: Spacing.half },
  error: { fontSize: 14, textAlign: 'center' },
  ok: { fontSize: 14, fontWeight: 600 },
  promoRow: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.two },
});
