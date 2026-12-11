import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getErrorMessage } from '@/lib/api';

/** Hiển thị trạng thái đang tải / lỗi / rỗng cho một danh sách hoặc màn hình. */
export function StateView({
  loading,
  error,
  empty,
  onRetry,
}: {
  loading?: boolean;
  error?: unknown;
  empty?: string;
  onRetry?: () => void;
}) {
  const theme = useTheme();
  if (loading) {
    return (
      <View style={styles.box}>
        <ActivityIndicator color={theme.primary} />
        <ThemedText type="small" themeColor="textSecondary">
          Đang tải… (lần đầu có thể mất ~30 giây vì máy chủ đang khởi động)
        </ThemedText>
      </View>
    );
  }
  if (error) {
    return (
      <View style={styles.box}>
        <ThemedText type="small" style={{ color: theme.danger, textAlign: 'center' }}>
          {getErrorMessage(error)}
        </ThemedText>
        {onRetry ? <Button title="Thử lại" variant="outline" onPress={onRetry} /> : null}
      </View>
    );
  }
  if (empty) {
    return (
      <View style={styles.box}>
        <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center' }}>
          {empty}
        </ThemedText>
      </View>
    );
  }
  return null;
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.five },
});
