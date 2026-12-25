import { PAYMENT_METHOD_LABEL } from '@booking-sport/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { StatusBadge } from '@/components/booking-card';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { StarPicker, Stars } from '@/components/stars';
import { StateView } from '@/components/state-view';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useBooking, useCancelBooking, useConfirmBooking } from '@/hooks/use-bookings';
import { useCreateReview } from '@/hooks/use-reviews';
import { useTheme } from '@/hooks/use-theme';
import { getErrorMessage } from '@/lib/api';
import { formatDateVN, formatVND } from '@/lib/format';

export default function BookingDetailScreen() {
  const { id, created } = useLocalSearchParams<{ id: string; created?: string }>();
  const theme = useTheme();
  const booking = useBooking(id);
  const cancel = useCancelBooking();
  const confirm = useConfirmBooking();
  const [askCancel, setAskCancel] = useState(false);
  const [reason, setReason] = useState('');

  const back = () => (router.canGoBack() ? router.back() : router.replace('/bookings'));

  if (!booking.data) {
    return (
      <Screen>
        <Button title="‹ Quay lại" variant="outline" onPress={back} />
        <StateView loading={booking.isLoading} error={booking.error} onRetry={() => void booking.refetch()} />
      </Screen>
    );
  }

  const b = booking.data;
  const actionError = cancel.error || confirm.error;

  return (
    <Screen>
      <Button title="‹ Lịch đặt" variant="outline" onPress={() => router.replace('/bookings')} />

      {created ? (
        <View style={[styles.banner, { backgroundColor: theme.primary }]}>
          <ThemedText type="smallBold" style={{ color: theme.primaryText }}>
            Đặt sân thành công!
          </ThemedText>
          <ThemedText type="small" style={{ color: theme.primaryText }}>
            Chủ sân sẽ xác nhận lượt đặt của bạn. Bạn thanh toán khi tới sân.
          </ThemedText>
        </View>
      ) : null}

      <View style={styles.header}>
        <ThemedText type="subtitle" style={styles.title}>
          {b.startTime}–{b.endTime}
        </ThemedText>
        <StatusBadge status={b.status} />
      </View>
      <ThemedText themeColor="textSecondary">{formatDateVN(b.date)}</ThemedText>

      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="smallBold">{b.venue.name}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {b.venue.address}
        </ThemedText>
        <View style={[styles.divider, { backgroundColor: theme.border }]} />
        <Row label="Mã đặt sân" value={b.code} />
        <Row label="Sân" value={`${b.court.name}${b.court.sportName ? ` · ${b.court.sportName}` : ''}`} />
        <Row label="Số khung" value={`${b.slots.length}`} />
        <Row label="Thanh toán" value={PAYMENT_METHOD_LABEL[b.paymentMethod]} />
        {b.discount ? <Row label={`Giảm giá${b.promotionCode ? ` (${b.promotionCode})` : ''}`} value={`−${formatVND(b.discount)}`} /> : null}
        <Row label="Tổng tiền" value={formatVND(b.finalPrice)} />
        {b.venue.phone ? <Row label="Điện thoại sân" value={b.venue.phone} /> : null}
        {b.customer ? <Row label="Khách" value={`${b.customer.name} · ${b.customer.phone}`} /> : null}
        {b.note ? <Row label="Ghi chú" value={b.note} /> : null}
        {b.status === 'cancelled' ? (
          <Row
            label="Hủy bởi"
            value={`${b.cancelledBy === 'owner' ? 'Chủ sân' : b.cancelledBy === 'system' ? 'Hệ thống' : 'Khách'}${b.cancelReason ? ` · ${b.cancelReason}` : ''}`}
          />
        ) : null}
      </View>

      {b.status === 'pending' && !b.canConfirm ? (
        <ThemedText type="small" themeColor="textSecondary">
          Lượt đặt đang chờ chủ sân xác nhận. Giờ này đã được giữ cho bạn.
        </ThemedText>
      ) : null}

      {b.canReview ? <ReviewForm bookingId={b.id} /> : null}
      {b.reviewRating ? (
        <View style={styles.reviewed}>
          <ThemedText type="small" themeColor="textSecondary">
            Bạn đã đánh giá
          </ThemedText>
          <Stars value={b.reviewRating} />
        </View>
      ) : null}

      {actionError ? <Text style={[styles.error, { color: theme.danger }]}>{getErrorMessage(actionError)}</Text> : null}

      {b.canConfirm ? (
        <Button title="Xác nhận lượt đặt" loading={confirm.isPending} onPress={() => confirm.mutate(b.id)} />
      ) : null}

      {b.canCancel && !askCancel ? (
        <Button
          title={b.customer ? 'Từ chối / Hủy lượt đặt' : 'Hủy đặt sân'}
          variant="outline"
          onPress={() => setAskCancel(true)}
        />
      ) : null}

      {askCancel ? (
        <View style={[styles.card, { borderColor: theme.danger, borderWidth: 1 }]}>
          <ThemedText type="smallBold">Hủy lượt đặt này?</ThemedText>
          <TextField label="Lý do (không bắt buộc)" value={reason} onChangeText={setReason} maxLength={300} />
          <Button
            title="Xác nhận hủy"
            loading={cancel.isPending}
            onPress={() =>
              cancel.mutate({ id: b.id, reason: reason.trim() || undefined }, { onSuccess: () => setAskCancel(false) })
            }
          />
          <Button title="Không hủy" variant="outline" onPress={() => setAskCancel(false)} />
        </View>
      ) : null}

      {!b.canCancel && (b.status === 'confirmed' || b.status === 'pending') && !b.started && !b.customer ? (
        <ThemedText type="small" themeColor="textSecondary">
          Đã quá thời hạn hủy online. Muốn đổi lịch, vui lòng gọi cho chủ sân.
        </ThemedText>
      ) : null}
    </Screen>
  );
}

function ReviewForm({ bookingId }: { bookingId: string }) {
  const theme = useTheme();
  const booking = useBooking(bookingId);
  const create = useCreateReview(booking.data!);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');

  return (
    <View style={[styles.card, { borderColor: theme.primary, borderWidth: 1.5 }]}>
      <ThemedText type="smallBold">Bạn thấy sân thế nào?</ThemedText>
      <StarPicker value={rating} onChange={setRating} />
      <TextField
        label="Nhận xét (không bắt buộc)"
        placeholder="Mặt sân, ánh sáng, thái độ phục vụ…"
        value={comment}
        onChangeText={setComment}
        multiline
        maxLength={1000}
      />
      {create.error ? <Text style={[styles.error, { color: theme.danger }]}>{getErrorMessage(create.error)}</Text> : null}
      <Button
        title="Gửi đánh giá"
        disabled={!rating}
        loading={create.isPending}
        onPress={() => create.mutate({ rating, comment: comment.trim() || undefined })}
      />
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold" style={styles.value}>
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.one },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  title: { lineHeight: 38 },
  card: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.two },
  divider: { height: 1, marginVertical: Spacing.one },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.three },
  value: { flexShrink: 1, textAlign: 'right' },
  error: { fontSize: 14, textAlign: 'center' },
  reviewed: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
