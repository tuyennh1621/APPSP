import { Platform } from 'react-native';

/**
 * Địa chỉ backend.
 * - Đặt EXPO_PUBLIC_API_URL trong apps/mobile/.env để trỏ tới server Render, ví dụ:
 *   EXPO_PUBLIC_API_URL=https://sportbook-api.onrender.com
 * - Không đặt: dùng backend chạy trên máy tính. Máy ảo Android gọi máy tính qua 10.0.2.2,
 *   web và iOS simulator dùng localhost.
 */
const localhost = Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || localhost).replace(/\/$/, '');
