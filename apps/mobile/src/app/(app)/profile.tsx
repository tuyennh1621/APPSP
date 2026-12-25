import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { API_URL } from '@/lib/config';
import { useAuth } from '@/stores/auth-store';

const ROLE_LABEL = { customer: 'Khách hàng', owner: 'Chủ sân', admin: 'Quản trị viên' } as const;

export default function ProfileScreen() {
  const theme = useTheme();
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);

  return (
    <Screen>
      <Button title="‹ Quay lại" variant="outline" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <ThemedText type="subtitle">{user?.name}</ThemedText>

      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <Row label="Số điện thoại" value={user?.phone} />
        {user?.email ? <Row label="Email" value={user.email} /> : null}
        <Row label="Vai trò" value={user ? ROLE_LABEL[user.role] : ''} />
      </View>

      <Button title="Sửa hồ sơ, đổi mật khẩu" variant="outline" onPress={() => router.push('/account/edit')} />
      {!user?.email ? (
        <ThemedText type="small" style={{ color: theme.danger }}>
          Bạn chưa có email: thêm email để lấy lại mật khẩu khi quên.
        </ThemedText>
      ) : null}
      <Button title="Lịch đặt của tôi" variant="outline" onPress={() => router.push('/bookings')} />
      {user?.role === 'owner' || user?.role === 'admin' ? (
        <>
          <Button title="Quản lý lịch đặt sân" onPress={() => router.push('/owner/bookings')} />
          <Button title={user.role === 'admin' ? 'Quản lý & duyệt sân' : 'Sân của tôi'} variant="outline" onPress={() => router.push('/manage')} />
          <Button title="Báo cáo doanh thu" variant="outline" onPress={() => router.push('/manage/reports')} />
          <Button title="Mã khuyến mãi" variant="outline" onPress={() => router.push('/manage/promotions')} />
        </>
      ) : (
        <Button title="Bạn là chủ sân? Đăng ký sân" variant="outline" onPress={() => router.push('/manage/venue-form')} />
      )}
      <Button title="Đăng xuất" variant="outline" onPress={() => void logout()} />

      <View style={styles.links}>
        <ThemedText type="small" style={{ color: theme.primary }} onPress={() => router.push('/privacy')}>
          Chính sách quyền riêng tư
        </ThemedText>
        <ThemedText type="small" style={{ color: theme.primary }} onPress={() => router.push('/terms')}>
          Điều khoản sử dụng
        </ThemedText>
      </View>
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
  links: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.four },
});
