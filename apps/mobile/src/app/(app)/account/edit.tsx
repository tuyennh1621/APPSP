import { ChangePasswordSchema, UpdateProfileSchema, type AuthResponse, type PublicUser } from '@booking-sport/shared';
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
import { validate } from '@/lib/form';
import { useAuth } from '@/stores/auth-store';

export default function EditAccountScreen() {
  const theme = useTheme();
  const user = useAuth((s) => s.user);
  const applyAuth = useAuth((s) => s.applyAuth);

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({});
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [changing, setChanging] = useState(false);

  async function saveProfile() {
    setProfileMsg(null);
    const { data, errors } = validate(UpdateProfileSchema, { name, email: email.trim() || undefined });
    setProfileErrors(errors);
    if (!data) return;
    setSaving(true);
    try {
      const res = await api.patch<PublicUser>('/users/me', data);
      useAuth.setState({ user: res.data });
      setProfileMsg({ ok: true, text: 'Đã lưu thông tin.' });
    } catch (err) {
      setProfileMsg({ ok: false, text: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  async function changePassword() {
    setPwMsg(null);
    const { data, errors } = validate(ChangePasswordSchema, { currentPassword: current, newPassword: next });
    setPwErrors(errors);
    if (!data) return;
    setChanging(true);
    try {
      const res = await api.post<AuthResponse>('/auth/change-password', data);
      await applyAuth(res.data);
      setCurrent('');
      setNext('');
      setPwMsg({ ok: true, text: 'Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất.' });
    } catch (err) {
      setPwMsg({ ok: false, text: getErrorMessage(err) });
    } finally {
      setChanging(false);
    }
  }

  return (
    <Screen>
      <Button title="‹ Tài khoản" variant="outline" onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))} />
      <ThemedText type="subtitle" style={styles.title}>
        Sửa hồ sơ
      </ThemedText>

      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <TextField label="Họ tên" value={name} onChangeText={setName} error={profileErrors.name} />
        <TextField
          label="Email"
          placeholder="ban@email.com"
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
          error={profileErrors.email}
        />
        <ThemedText type="small" themeColor="textSecondary">
          Số điện thoại {user?.phone} dùng để đăng nhập, không đổi được. Email dùng để nhận mã khi quên mật khẩu.
        </ThemedText>
        {profileMsg ? <Text style={{ color: profileMsg.ok ? theme.primary : theme.danger }}>{profileMsg.text}</Text> : null}
        <Button title="Lưu thông tin" loading={saving} onPress={() => void saveProfile()} />
      </View>

      <ThemedText type="smallBold">Đổi mật khẩu</ThemedText>
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <TextField label="Mật khẩu hiện tại" secureToggle value={current} onChangeText={setCurrent} error={pwErrors.currentPassword} />
        <TextField
          label="Mật khẩu mới"
          placeholder="Ít nhất 8 ký tự, có chữ và số"
          secureToggle
          autoComplete="new-password"
          value={next}
          onChangeText={setNext}
          error={pwErrors.newPassword}
        />
        {pwMsg ? <Text style={{ color: pwMsg.ok ? theme.primary : theme.danger }}>{pwMsg.text}</Text> : null}
        <Button title="Đổi mật khẩu" loading={changing} onPress={() => void changePassword()} />
      </View>

      <Button title="Xóa tài khoản" variant="outline" onPress={() => router.push('/account/delete')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { lineHeight: 38 },
  card: { borderRadius: Radius.lg, padding: Spacing.three, gap: Spacing.three },
});
