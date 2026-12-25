import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api, getErrorMessage } from '@/lib/api';
import { useAuth } from '@/stores/auth-store';

const CONFIRM_WORD = 'XÓA';

export default function DeleteAccountScreen() {
  const theme = useTheme();
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const isOwner = user?.role === 'owner' || user?.role === 'admin';
  const ready = password.length > 0 && confirm.trim().toUpperCase() === CONFIRM_WORD;

  async function onDelete() {
    setError('');
    setLoading(true);
    try {
      await api.delete('/users/me', { data: { password } });
      await logout();
    } catch (err) {
      setError(getErrorMessage(err));
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Button title="‹ Quay lại" variant="outline" onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))} />
      <ThemedText type="subtitle" style={styles.title}>
        Xóa tài khoản
      </ThemedText>

      <View style={[styles.card, { borderColor: theme.danger }]}>
        <ThemedText type="smallBold">Khi xóa tài khoản:</ThemedText>
        <ThemedText type="small">• Tên, số điện thoại, email và thông báo của bạn bị xóa vĩnh viễn, không khôi phục được.</ThemedText>
        <ThemedText type="small">• Các lượt đặt sân sắp tới sẽ bị hủy và giờ đó được nhả cho người khác.</ThemedText>
        <ThemedText type="small">• Lượt đặt đã qua và đánh giá được giữ lại ở dạng ẩn danh ("Người dùng đã xóa").</ThemedText>
        {isOwner ? (
          <ThemedText type="small">
            • Các sân bạn quản lý sẽ bị ẩn và lượt đặt sắp tới ở các sân đó sẽ bị hủy, khách được thông báo.
          </ThemedText>
        ) : null}
        <ThemedText type="small">• Số điện thoại có thể dùng để đăng ký lại tài khoản mới sau này.</ThemedText>
      </View>

      <TextField label="Mật khẩu" secureToggle value={password} onChangeText={setPassword} />
      <TextField
        label={`Gõ "${CONFIRM_WORD}" để xác nhận`}
        autoCapitalize="characters"
        value={confirm}
        onChangeText={setConfirm}
      />
      {error ? <Text style={[styles.error, { color: theme.danger }]}>{error}</Text> : null}
      <Button title="Xóa vĩnh viễn tài khoản" disabled={!ready} loading={loading} onPress={() => void onDelete()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { lineHeight: 38 },
  card: { borderWidth: 1.5, borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.two },
  error: { fontSize: 14, textAlign: 'center' },
});
