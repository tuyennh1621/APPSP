import { LoginSchema } from '@booking-sport/shared';
import { Link } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getErrorMessage } from '@/lib/api';
import { validate } from '@/lib/form';
import { useAuth } from '@/stores/auth-store';

export default function LoginScreen() {
  const theme = useTheme();
  const login = useAuth((s) => s.login);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit() {
    setFormError('');
    const { data, errors } = validate(LoginSchema, { phone, password });
    setErrors(errors);
    if (!data) return;
    setLoading(true);
    try {
      await login(data); // đăng nhập xong, router tự chuyển sang (app)
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen center>
      <View style={styles.header}>
        <ThemedText type="subtitle">Booking Sport</ThemedText>
        <ThemedText themeColor="textSecondary">Đặt sân thể thao nhanh, không lo trùng giờ</ThemedText>
      </View>

      <TextField
        label="Số điện thoại"
        placeholder="0912 345 678"
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        value={phone}
        onChangeText={setPhone}
        error={errors.phone}
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        ref={passwordRef}
        label="Mật khẩu"
        placeholder="Mật khẩu"
        secureToggle
        autoComplete="current-password"
        textContentType="password"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        returnKeyType="go"
        onSubmitEditing={onSubmit}
      />

      <Link href="/forgot-password" style={styles.forgot}>
        <Text style={[styles.link, { color: theme.primary, fontSize: 14 }]}>Quên mật khẩu?</Text>
      </Link>

      {formError ? <Text style={[styles.formError, { color: theme.danger }]}>{formError}</Text> : null}

      <Button title="Đăng nhập" loading={loading} onPress={onSubmit} />

      <View style={styles.footer}>
        <ThemedText themeColor="textSecondary">Chưa có tài khoản?</ThemedText>
        <Link href="/register" replace>
          <Text style={[styles.link, { color: theme.primary }]}>Đăng ký</Text>
        </Link>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: Spacing.one, marginBottom: Spacing.three },
  formError: { fontSize: 14, textAlign: 'center' },
  footer: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.one, marginTop: Spacing.two },
  link: { fontSize: 16, fontWeight: 600 },
  forgot: { alignSelf: 'flex-end' },
});
