import type { UploadSignature } from '@booking-sport/shared';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { api } from './api';

/** Chọn ảnh từ máy (điện thoại: thư viện ảnh; web: hộp chọn file). Trả về null nếu bỏ qua. */
export async function pickImage(): Promise<ImagePicker.ImagePickerAsset | null> {
  if (Platform.OS !== 'web') {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) throw new Error('Bạn chưa cho phép truy cập ảnh');
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.8,
    allowsEditing: true,
    aspect: [16, 9],
  });
  return result.canceled ? null : (result.assets[0] ?? null);
}

/**
 * Upload thẳng lên Cloudinary bằng chữ ký do server cấp (API secret không nằm trong app).
 * Trả về link ảnh https://res.cloudinary.com/...
 */
export async function uploadImage(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  const { data: sig } = await api.get<UploadSignature>('/uploads/signature');
  const form = new FormData();
  if (Platform.OS === 'web') {
    form.append('file', await (await fetch(asset.uri)).blob());
  } else {
    const name = asset.fileName ?? `venue-${Date.now()}.jpg`;
    form.append('file', { uri: asset.uri, name, type: asset.mimeType ?? 'image/jpeg' } as unknown as Blob);
  }
  form.append('api_key', sig.apiKey);
  form.append('timestamp', String(sig.timestamp));
  form.append('signature', sig.signature);
  form.append('folder', sig.folder);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, { method: 'POST', body: form });
  const json = (await res.json()) as { secure_url?: string; error?: { message: string } };
  if (!res.ok || !json.secure_url) throw new Error(json.error?.message ?? 'Tải ảnh lên thất bại');
  return json.secure_url;
}

/** Ảnh thu nhỏ qua Cloudinary để danh sách tải nhanh. */
export function thumb(url: string, width = 600): string {
  return url.includes('/image/upload/') ? url.replace('/image/upload/', `/image/upload/c_fill,w_${width},h_${Math.round((width * 9) / 16)},q_auto,f_auto/`) : url;
}
