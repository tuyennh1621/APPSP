# Booking Sport Mobile (Expo SDK 58)

App Android (chạy được cả trên trình duyệt) viết bằng React Native + Expo Router.

## Chạy thử

Từ thư mục gốc repo:

```bash
npm install
npm run dev:web      # mở app trên trình duyệt (nhanh nhất để test)
npm run dev:mobile   # mở Expo dev server, bấm "a" để chạy trên máy ảo Android
```

## Backend

Mặc định app gọi server trên Render: `https://sportbook-api-opcw.onrender.com` (gói Free: lần gọi đầu sau 15 phút không dùng sẽ chậm khoảng 30–60 giây vì server đang khởi động lại).

Muốn dùng backend chạy trên máy tính, tạo `apps/mobile/.env`:

```
EXPO_PUBLIC_API_URL=http://localhost:4000     # chạy trên web
EXPO_PUBLIC_API_URL=http://10.0.2.2:4000      # chạy trên máy ảo Android
```

Đổi `.env` xong phải tắt và chạy lại.

## Cấu trúc

```
src/
├── app/                 # Màn hình (Expo Router)
│   ├── _layout.tsx      # Kiểm tra đăng nhập, Stack.Protected chia (auth) / (app)
│   ├── (auth)/          # login, register — chỉ vào được khi chưa đăng nhập
│   └── (app)/           # màn hình sau đăng nhập
├── components/          # Button, TextField, Screen, ThemedText...
├── lib/
│   ├── api.ts           # axios + tự refresh token khi gặp 401
│   ├── config.ts        # API_URL
│   ├── form.ts          # validate form bằng Zod schema dùng chung với backend
│   └── token-storage    # SecureStore trên điện thoại, localStorage trên web
└── stores/auth-store.ts # Zustand: user, login, register, logout
```

Validation dùng chung `@booking-sport/shared` với backend, nên lỗi hiện trên app khớp với lỗi server trả về.

Styling dùng `StyleSheet` + theme trong `src/constants/theme.ts` (sáng/tối). NativeWind có thể thêm sau.
