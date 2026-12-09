# Mobile (React Native + Expo)

Thư mục này để trống cho tới khi khởi tạo Expo. Từ thư mục `apps/` chạy:

```bash
npx create-expo-app@latest mobile --template default
cd mobile
npx expo install expo-router @tanstack/react-query zustand axios nativewind socket.io-client
```

Đặt `"name": "mobile"` trong `package.json` để chạy `npm run dev:mobile` từ thư mục gốc.

Cấu trúc gợi ý: `app/` (Expo Router), `components/`, `features/`, `hooks/`, `services/`, `stores/`, `types/`.
