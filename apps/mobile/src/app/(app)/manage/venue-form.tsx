import { CreateVenueSchema } from '@booking-sport/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Screen } from '@/components/screen';
import { StateView } from '@/components/state-view';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useCreateVenue, useUpdateVenue } from '@/hooks/use-manage';
import { useTheme } from '@/hooks/use-theme';
import { useSports, useVenue } from '@/hooks/use-venues';
import { getErrorMessage } from '@/lib/api';
import { validate } from '@/lib/form';
import { getCurrentCoords } from '@/lib/location';
import { pickImage, thumb, uploadImage } from '@/lib/upload';
import { useAuth } from '@/stores/auth-store';

type Form = {
  name: string;
  address: string;
  phone: string;
  description: string;
  openTime: string;
  closeTime: string;
  lat: string;
  lng: string;
  sportIds: string[];
  images: string[];
};

const EMPTY: Form = {
  name: '',
  address: '',
  phone: '',
  description: '',
  openTime: '05:00',
  closeTime: '23:00',
  lat: '',
  lng: '',
  sportIds: [],
  images: [],
};

/** Đăng ký sân mới hoặc sửa sân (khi có ?id=). */
export default function VenueFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const theme = useTheme();
  const sports = useSports();
  const existing = useVenue(id ?? '');
  const create = useCreateVenue();
  const update = useUpdateVenue(id ?? '');
  const reloadUser = useAuth((s) => s.reloadUser);
  const role = useAuth((s) => s.user?.role);

  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  useEffect(() => {
    const v = existing.data;
    if (!v) return;
    setForm({
      name: v.name,
      address: v.address,
      phone: v.phone ?? '',
      description: v.description ?? '',
      openTime: v.openTime,
      closeTime: v.closeTime,
      lat: String(v.lat),
      lng: String(v.lng),
      sportIds: v.sports.map((s) => s.id),
      images: v.images,
    });
  }, [existing.data]);

  const set = (key: keyof Form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const mutation = id ? update : create;

  async function locate() {
    setLocError('');
    setLocating(true);
    try {
      const coords = await getCurrentCoords();
      if (!coords) setLocError('Bạn chưa cho phép truy cập vị trí. Có thể nhập tọa độ bằng tay.');
      else setForm((f) => ({ ...f, lat: String(coords.lat), lng: String(coords.lng) }));
    } catch {
      setLocError('Không lấy được vị trí. Có thể nhập tọa độ bằng tay.');
    } finally {
      setLocating(false);
    }
  }

  async function addPhoto() {
    setUploadError('');
    try {
      const asset = await pickImage();
      if (!asset) return;
      setUploading(true);
      const url = await uploadImage(asset);
      setForm((f) => ({ ...f, images: [...f.images, url] }));
    } catch (err) {
      setUploadError(getErrorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit() {
    const { data, errors } = validate(CreateVenueSchema, {
      name: form.name,
      address: form.address,
      phone: form.phone.trim() || undefined,
      description: form.description.trim() || undefined,
      openTime: form.openTime.trim(),
      closeTime: form.closeTime.trim(),
      lat: form.lat.trim() === '' ? undefined : Number(form.lat.replace(',', '.')),
      lng: form.lng.trim() === '' ? undefined : Number(form.lng.replace(',', '.')),
      sportIds: form.sportIds,
      images: form.images,
    });
    if (errors.lat || errors.lng) errors.lat = 'Cần vị trí sân: bấm "Lấy vị trí hiện tại" hoặc nhập tọa độ';
    setErrors(errors);
    if (!data) return;
    const venue = await mutation.mutateAsync(data);
    // Khách hàng vừa đăng ký sân đầu tiên -> đã thành chủ sân, lấy token mới
    if (!id && role === 'customer') await reloadUser();
    router.replace({ pathname: '/manage/[venueId]', params: { venueId: venue.id, created: id ? undefined : '1' } });
  }

  if (id && !existing.data) {
    return (
      <Screen>
        <StateView loading={existing.isLoading} error={existing.error} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Button title="‹ Quay lại" variant="outline" onPress={() => (router.canGoBack() ? router.back() : router.replace('/manage'))} />
      <ThemedText type="subtitle" style={styles.title}>
        {id ? 'Sửa thông tin sân' : 'Đăng ký sân mới'}
      </ThemedText>
      {!id ? (
        <ThemedText type="small" themeColor="textSecondary">
          Sau khi đăng ký, bạn thêm sân con và bảng giá. Sân hiện cho khách khi admin duyệt.
        </ThemedText>
      ) : null}

      <TextField label="Tên sân" placeholder="Ví dụ: Sân cầu lông Hòa Bình" value={form.name} onChangeText={set('name')} error={errors.name} />
      <TextField label="Địa chỉ" placeholder="Số nhà, đường, phường, quận" value={form.address} onChangeText={set('address')} error={errors.address} />
      <TextField label="Số điện thoại sân" placeholder="0909 123 456" keyboardType="phone-pad" value={form.phone} onChangeText={set('phone')} error={errors.phone} />

      <View style={styles.row2}>
        <View style={styles.flex}>
          <TextField label="Giờ mở cửa" placeholder="05:00" value={form.openTime} onChangeText={set('openTime')} error={errors.openTime} />
        </View>
        <View style={styles.flex}>
          <TextField label="Giờ đóng cửa" placeholder="23:00" value={form.closeTime} onChangeText={set('closeTime')} error={errors.closeTime} />
        </View>
      </View>

      <ThemedText type="smallBold">Môn thể thao</ThemedText>
      <View style={styles.wrap}>
        {sports.data?.map((s) => {
          const on = form.sportIds.includes(s.id);
          return (
            <Chip
              key={s.id}
              label={s.name}
              selected={on}
              onPress={() =>
                setForm((f) => ({ ...f, sportIds: on ? f.sportIds.filter((x) => x !== s.id) : [...f.sportIds, s.id] }))
              }
            />
          );
        })}
      </View>

      <ThemedText type="smallBold">Vị trí sân</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Đứng tại sân rồi bấm nút dưới, hoặc lấy tọa độ từ Google Maps (nhấn giữ trên bản đồ).
      </ThemedText>
      <Button title={locating ? 'Đang lấy vị trí…' : 'Lấy vị trí hiện tại'} variant="outline" loading={locating} onPress={() => void locate()} />
      <View style={styles.row2}>
        <View style={styles.flex}>
          <TextField label="Vĩ độ (lat)" placeholder="10.7731" keyboardType="numeric" value={form.lat} onChangeText={set('lat')} error={errors.lat} />
        </View>
        <View style={styles.flex}>
          <TextField label="Kinh độ (lng)" placeholder="106.6679" keyboardType="numeric" value={form.lng} onChangeText={set('lng')} />
        </View>
      </View>
      {locError ? <Text style={{ color: theme.danger }}>{locError}</Text> : null}

      <ThemedText type="smallBold">Ảnh sân ({form.images.length}/10)</ThemedText>
      {id ? (
        <>
          <View style={styles.wrap}>
            {form.images.map((url, i) => (
              <View key={url} style={styles.photoBox}>
                <Image source={{ uri: thumb(url, 300) }} style={styles.photo} accessibilityLabel={`Ảnh ${i + 1}`} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Xóa ảnh ${i + 1}`}
                  onPress={() => setForm((f) => ({ ...f, images: f.images.filter((x) => x !== url) }))}
                  style={styles.photoRemove}>
                  <Text style={styles.photoRemoveText}>✕</Text>
                </Pressable>
                {i === 0 ? <Text style={styles.cover}>Ảnh bìa</Text> : null}
              </View>
            ))}
          </View>
          {form.images.length < 10 ? (
            <Button title={uploading ? 'Đang tải ảnh…' : '+ Thêm ảnh'} variant="outline" loading={uploading} onPress={() => void addPhoto()} />
          ) : null}
          {uploadError ? <Text style={{ color: theme.danger }}>{uploadError}</Text> : null}
          <ThemedText type="small" themeColor="textSecondary">
            Nhớ bấm "Lưu thay đổi" sau khi thêm hoặc xóa ảnh.
          </ThemedText>
        </>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          Bạn thêm ảnh sân sau khi đăng ký xong (trong mục Sửa thông tin).
        </ThemedText>
      )}

      <TextField
        label="Giới thiệu (không bắt buộc)"
        placeholder="Mặt sân, tiện ích, chỗ gửi xe…"
        multiline
        value={form.description}
        onChangeText={set('description')}
        error={errors.description}
      />

      {mutation.error ? <Text style={[styles.error, { color: theme.danger }]}>{getErrorMessage(mutation.error)}</Text> : null}
      <Button title={id ? 'Lưu thay đổi' : 'Đăng ký sân'} loading={mutation.isPending} onPress={() => void onSubmit().catch(() => {})} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { lineHeight: 38 },
  row2: { flexDirection: 'row', gap: Spacing.three },
  flex: { flex: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  error: { fontSize: 14, textAlign: 'center' },
  photoBox: { width: 104, height: 72, borderRadius: 8, overflow: 'hidden' },
  photo: { width: '100%', height: '100%' },
  photoRemove: { position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,.6)', alignItems: 'center', justifyContent: 'center' },
  photoRemoveText: { color: '#fff', fontSize: 12, fontWeight: 700 },
  cover: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,.55)', color: '#fff', fontSize: 11, textAlign: 'center', paddingVertical: 2 },
});
