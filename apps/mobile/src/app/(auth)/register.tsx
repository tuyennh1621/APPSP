import { RegisterSchema } from '@booking-sport/shared';
import { Link } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getErrorMessage } from '@/lib/api';
import { validate } from '@/lib/form';
import { useAuth } from '@/stores/auth-store';

export default function RegisterScreen() {
  const theme = useTheme();
  const register = useAuth((s) => s.register);

  const [form, setForm] = useState({ name: '', phone: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  async function onSubmit() {
    setFormError('');
    const { data, errors } = validate(RegisterSchema, {
      name: form.name,
      phone: form.phone,
      email: form.email.trim() || undefined,
      password: form.password,
    });
    if (form.password && form.confirm !== form.password) errors.confirm = 'Mật khẩu nhập lại không khớp';
    setErrors(errors);
    if (!data || errors.confirm) return;
    setLoading(true);
    try {
      await register(data);
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen center>
      <View style={styles.header}>
        <ThemedText type="subtitle">Tạo tài khoản</ThemedText>
        <ThemedText themeColor="textSecondary">Dùng số điện thoại để đặt và quản lý lịch sân</ThemedText>
      </View>

      <TextField label="Họ tên" placeholder="Nguyễn Văn A" autoComplete="name" value={form.name} onChangeText={set('name')} error={errors.name} />
      <TextField label="Số điện thoại" placeholder="0912 345 678" keyboardType="phone-pad" autoComplete="tel" value={form.phone} onChangeText={set('phone')} error={errors.phone} />
      <TextField label="Email (không bắt buộc)" placeholder="ban@email.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" value={form.email} onChangeText={set('email')} error={errors.email} />
      <TextField label="Mật khẩu" placeholder="Ít nhất 8 ký tự, có chữ và số" secureToggle autoComplete="new-password" value={form.password} onChangeText={set('password')} error={errors.password} />
      <TextField label="Nhập lại mật khẩu" placeholder="Nhập lại mật khẩu" secureToggle autoComplete="new-password" value={form.confirm} onChangeText={set('confirm')} error={errors.confirm} onSubmitEditing={onSubmit} />

      {formError ? <Text style={[styles.formError, { color: theme.danger }]}>{formError}</Text> : null}

      <Button title="Đăng ký" loading={loading} onPress={onSubmit} />
      <ThemedText type="small" themeColor="textSecondary" style={styles.legal}>
        Bằng việc đăng ký, bạn đồng ý với{' '}
        <Link href="/terms">
          <Text style={{ color: theme.primary }}>Điều khoản sử dụng</Text>
        </Link>{' '}
        và{' '}
        <Link href="/privacy">
          <Text style={{ color: theme.primary }}>Chính sách quyền riêng tư</Text>
        </Link>
        . Nên nhập email để lấy lại mật khẩu khi quên.
      </ThemedText>

      <View style={styles.footer}>
        <ThemedText themeColor="textSecondary">Đã có tài khoản?</ThemedText>
        <Link href="/login" replace>
          <Text style={[styles.link, { color: theme.primary }]}>Đăng nhập</Text>
        </Link>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: Spacing.one, marginBottom: Spacing.two },
  formError: { fontSize: 14, textAlign: 'center' },
  footer: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.one, marginTop: Spacing.two },
  link: { fontSize: 16, fontWeight: 600 },
  legal: { textAlign: 'center' },
});
