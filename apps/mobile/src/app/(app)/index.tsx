import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { API_URL } from '@/lib/config';
import { useAuth } from '@/stores/auth-store';

const ROLE_LABEL = { customer: 'Khách hàng', owner: 'Chủ sân', admin: 'Quản trị viên' } as const;

/** Trang chủ tạm: xác nhận đăng nhập thành công. Danh sách sân sẽ làm ở module Venues. */
export default function HomeScreen() {
  const theme = useTheme();
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);

  return (
    <Screen>
      <ThemedText type="subtitle">Xin chào, {user?.name}</ThemedText>

      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <Row label="Số điện thoại" value={user?.phone} />
        {user?.email ? <Row label="Email" value={user.email} /> : null}
        <Row label="Vai trò" value={user ? ROLE_LABEL[user.role] : ''} />
      </View>

      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="smallBold">Sắp có</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Tìm sân gần bạn, xem lịch trống và đặt sân sẽ có ở bản tiếp theo.
        </ThemedText>
      </View>

      <Button title="Đăng xuất" variant="outline" onPress={() => void logout()} />

      <ThemedText type="small" themeColor="textSecondary" style={styles.api}>
        Máy chủ: {API_URL}
      </ThemedText>
    </Screen>
  );
}

function Row({ label, value }: { label: string; value?: string }) {
  return (
    <View style={styles.row}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold">{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.two },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.three },
  api: { textAlign: 'center' },
});
