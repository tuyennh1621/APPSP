import type { ReviewDto } from '@booking-sport/shared';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { StateView } from '@/components/state-view';
import { Stars } from '@/components/stars';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useReplyReview, useVenueReviews } from '@/hooks/use-reviews';
import { useTheme } from '@/hooks/use-theme';
import { getErrorMessage } from '@/lib/api';

/** Tổng quan số sao + danh sách đánh giá của một sân; chủ sân phản hồi ngay tại đây. */
export function VenueReviews({ venueId }: { venueId: string }) {
  const theme = useTheme();
  const reviews = useVenueReviews(venueId);

  if (!reviews.data) return <StateView loading={reviews.isLoading} error={reviews.error} />;
  const { summary, items } = reviews.data;
  const max = Math.max(1, ...summary.distribution);

  return (
    <View style={styles.wrap}>
      <ThemedText type="smallBold">Đánh giá</ThemedText>
      {summary.ratingCount === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          Chưa có đánh giá. Khách đã chơi xong có thể đánh giá trong mục Lịch đặt.
        </ThemedText>
      ) : (
        <View style={[styles.summary, { backgroundColor: theme.backgroundElement }]}>
          <View style={styles.big}>
            <Text style={[styles.avg, { color: theme.text }]}>{summary.ratingAvg.toFixed(1).replace('.', ',')}</Text>
            <Stars value={summary.ratingAvg} />
            <ThemedText type="small" themeColor="textSecondary">
              {summary.ratingCount} đánh giá
            </ThemedText>
          </View>
          <View style={styles.bars}>
            {[5, 4, 3, 2, 1].map((star) => (
              <View key={star} style={styles.barRow}>
                <ThemedText type="small" themeColor="textSecondary" style={styles.barLabel}>
                  {star}★
                </ThemedText>
                <View style={[styles.barTrack, { backgroundColor: theme.backgroundSelected }]}>
                  <View
                    style={[styles.barFill, { width: `${(summary.distribution[star - 1] / max) * 100}%` }]}
                  />
                </View>
              </View>
            ))}
          </View>
        </View>
      )}
      {items.map((r) => (
        <ReviewItem key={r.id} review={r} venueId={venueId} />
      ))}
    </View>
  );
}

function ReviewItem({ review, venueId }: { review: ReviewDto; venueId: string }) {
  const theme = useTheme();
  const reply = useReplyReview(venueId);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');

  return (
    <View style={[styles.item, { borderColor: theme.border }]}>
      <View style={styles.itemHead}>
        <ThemedText type="smallBold">{review.authorName}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {new Date(review.createdAt).toLocaleDateString('vi-VN')}
        </ThemedText>
      </View>
      <Stars value={review.rating} />
      {review.courtName ? (
        <ThemedText type="small" themeColor="textSecondary">
          {review.courtName}
        </ThemedText>
      ) : null}
      {review.comment ? <ThemedText type="small">{review.comment}</ThemedText> : null}
      {review.reply ? (
        <View style={[styles.reply, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">Phản hồi của chủ sân</ThemedText>
          <ThemedText type="small">{review.reply.text}</ThemedText>
        </View>
      ) : null}
      {review.canReply && !open ? <Button title="Phản hồi" variant="outline" onPress={() => setOpen(true)} /> : null}
      {open ? (
        <View style={styles.replyForm}>
          <TextField label="Phản hồi của bạn" value={text} onChangeText={setText} multiline maxLength={1000} />
          {reply.error ? <Text style={{ color: theme.danger }}>{getErrorMessage(reply.error)}</Text> : null}
          <Button
            title="Gửi phản hồi"
            loading={reply.isPending}
            disabled={!text.trim()}
            onPress={() => reply.mutate({ id: review.id, text: text.trim() }, { onSuccess: () => setOpen(false) })}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.three },
  summary: { flexDirection: 'row', borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.four, alignItems: 'center' },
  big: { alignItems: 'center', gap: 2 },
  avg: { fontSize: 36, fontWeight: 700 },
  bars: { flex: 1, gap: 4 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  barLabel: { width: 24 },
  barTrack: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: 8, backgroundColor: '#F59E0B', borderRadius: 4 },
  item: { borderTopWidth: 1, paddingTop: Spacing.three, gap: Spacing.one },
  itemHead: { flexDirection: 'row', justifyContent: 'space-between' },
  reply: { borderRadius: Radius.md, padding: Spacing.two, gap: 2, marginTop: Spacing.one },
  replyForm: { gap: Spacing.two },
});
