/**
 * Địa chỉ backend.
 * Mặc định dùng server đã deploy trên Render (nhánh develop).
 * Muốn dùng backend chạy trên máy tính thì tạo apps/mobile/.env:
 *   EXPO_PUBLIC_API_URL=http://localhost:4000     # web
 *   EXPO_PUBLIC_API_URL=http://10.0.2.2:4000      # máy ảo Android
 */
const RENDER_API = 'https://sportbook-api-opcw.onrender.com';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || RENDER_API).replace(/\/$/, '');

/** Email hỗ trợ hiển thị trong chính sách quyền riêng tư và điều khoản (đặt EXPO_PUBLIC_SUPPORT_EMAIL). */
export const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL || '';
export const SUPPORT_CONTACT = SUPPORT_EMAIL ? `email ${SUPPORT_EMAIL}` : 'kênh hỗ trợ ghi trên trang ứng dụng tại Google Play';
