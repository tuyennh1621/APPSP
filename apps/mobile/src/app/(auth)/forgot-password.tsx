import { ForgotPasswordSchema, ResetPasswordSchema, type AuthResponse } from '@booking-sport/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api, getErrorMessage } from '@/lib/api';
import { validate } from '@/lib/form';
import { useAuth } from '@/stores/auth-store';

/** Quên mật khẩu: nhập SĐT → nhận mã 6 số qua email → nhập mã + mật khẩu mới → đăng nhập luôn. */
export default function ForgotPasswordScreen() {
  const theme = useTheme();
  const applyAuth = useAuth((s) => s.applyAuth);
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [hint, setHint] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function sendCode() {
    setError('');
    const { data, errors } = validate(ForgotPasswordSchema, { phone });
    setErrors(errors);
    if (!data) return;
    setLoading(true);
    try {
      const res = await api.post<{ sent: boolean; emailHint: string | null }>('/auth/forgot-password', data);
      setHint(res.data.emailHint);
      setStep('code');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function reset() {
    setError('');
    const { data, errors } = validate(ResetPasswordSchema, { phone, code, newPassword: password });
    setErrors(errors);
    if (!data) return;
    setLoading(true);
    try {
      const res = await api.post<AuthResponse>('/auth/reset-password', data);
      await applyAuth(res.data); // đăng nhập xong, router tự chuyển vào app
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen center>
      <View style={styles.header}>
        <ThemedText type="subtitle">Quên mật khẩu</ThemedText>
        <ThemedText themeColor="textSecondary">
          {step === 'phone'
            ? 'Nhập số điện thoại đã đăng ký. Mã đặt lại mật khẩu sẽ được gửi tới email của tài khoản.'
            : hint
              ? `Nếu số điện thoại đúng, mã 6 số đã được gửi tới ${hint}. Mã có hiệu lực 15 phút.`
              : 'Nếu số điện thoại đã đăng ký và có email, mã 6 số đã được gửi tới email đó.'}
        </ThemedText>
      </View>

      {step === 'phone' ? (
        <>
          <TextField
            label="Số điện thoại"
            placeholder="0912 345 678"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
            error={errors.phone}
            onSubmitEditing={() => void sendCode()}
          />
          {error ? <Text style={[styles.error, { color: theme.danger }]}>{error}</Text> : null}
          <Button title="Gửi mã" loading={loading} onPress={() => void sendCode()} />
        </>
      ) : (
        <>
          <TextField
            label="Mã 6 số"
            placeholder="123456"
            keyboardType="number-pad"
            maxLength={6}
            autoComplete="one-time-code"
            value={code}
            onChangeText={setCode}
            error={errors.code}
          />
          <TextField
            label="Mật khẩu mới"
            placeholder="Ít nhất 8 ký tự, có chữ và số"
            secureToggle
            autoComplete="new-password"
            value={password}
            onChangeText={setPassword}
            error={errors.newPassword}
          />
          {error ? <Text style={[styles.error, { color: theme.danger }]}>{error}</Text> : null}
          <Button title="Đặt lại mật khẩu" loading={loading} onPress={() => void reset()} />
          <Button title="Gửi lại mã" variant="outline" onPress={() => void sendCode()} />
        </>
      )}

      <Button title="‹ Quay lại đăng nhập" variant="outline" onPress={() => router.replace('/login')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: Spacing.one, marginBottom: Spacing.two },
  error: { fontSize: 14, textAlign: 'center' },
});
