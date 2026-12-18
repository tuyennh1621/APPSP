import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { api } from './api';

// Khi app đang mở vẫn hiện thông báo
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/**
 * Xin quyền và gửi Expo push token lên server. Chỉ chạy trên điện thoại thật,
 * trong bản build có EAS projectId (Expo Go trên Android không hỗ trợ push).
 * Không làm gì và trả về null nếu không đủ điều kiện.
 */
export async function registerForPush(): Promise<string | null> {
  try {
    if (Platform.OS === 'web' || !Device.isDevice) return null;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) return null;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Mặc định',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return null;

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api.post('/users/me/push-tokens', { token });
    return token;
  } catch (err) {
    console.warn('Không đăng ký được push', err);
    return null;
  }
}

/** Bấm vào thông báo đẩy -> trả về bookingId/venueId để mở đúng màn hình. */
export function onPushOpened(handler: (data: { bookingId?: string; venueId?: string }) => void) {
  if (Platform.OS === 'web') return () => {};
  const sub = Notifications.addNotificationResponseReceivedListener((res) => {
    handler((res.notification.request.content.data ?? {}) as { bookingId?: string; venueId?: string });
  });
  return () => sub.remove();
}
