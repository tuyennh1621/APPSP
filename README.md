# Booking Sport

Ứng dụng đặt sân thể thao, triển khai trên Android.

## Tech stack

| Phần | Công nghệ |
|---|---|
| Mobile | React Native + Expo + TypeScript, Expo Router, TanStack Query, Zustand, Axios, StyleSheet + theme (NativeWind thêm sau) |
| Admin / Owner portal | ReactJS + TypeScript |
| Backend | Node.js + Express + TypeScript, REST, JWT, Zod, Socket.IO |
| Database | MongoDB Atlas + Mongoose |
| Dịch vụ | Firebase Cloud Messaging, Google Maps, Cloudinary, cổng thanh toán (sau) |

Kiến trúc: Modular Monolith, REST API.

## Cấu trúc

```
booking-sport/
├── apps/
│   ├── api/        # Node.js + Express
│   ├── mobile/     # React Native + Expo (khởi tạo bằng create-expo-app)
│   ├── admin/      # ReactJS Admin (sau)
│   └── owner/      # Owner portal (sau)
└── packages/
    └── shared/     # Types + Zod schema dùng chung
```

## Thiết kế database

| Collection | Ghi chú |
|---|---|
| users | role: customer / owner / admin |
| sports | Môn thể thao |
| venues | Địa điểm, `location` GeoJSON + index 2dsphere |
| courts | Sân con thuộc venue, gắn sport |
| pricingRules | Template khung giờ + giá theo ngày trong tuần |
| bookings | Đơn đặt sân, `expiresAt` khi đang pending |
| slotLocks | **Chống đặt trùng**: unique index `(courtId, date, slot)` + TTL `expiresAt` |
| payments | `transactionId` unique để webhook idempotent |
| reviews | `bookingId` unique (1 booking – 1 review) |

Không có collection TimeSlots: lịch trống = slot sinh từ `pricingRules` trừ đi `slotLocks` của ngày đó.

### Luồng đặt sân

1. Mở transaction, tạo booking `pending` với `expiresAt = now + 10 phút`.
2. Insert một `slotLock` cho mỗi slot. Trùng slot → lỗi `E11000` → rollback toàn bộ, trả 409.
3. Commit, emit Socket.IO vào room `court:{courtId}:{date}`.
4. Thanh toán thành công → booking `confirmed`, `$unset expiresAt` trên lock.
5. Hết hạn chưa trả → TTL xóa lock, cron chuyển booking sang `cancelled`.

> Transaction cần MongoDB replica set. Atlas có sẵn; local chạy `mongod --replSet rs0` rồi `rs.initiate()`.

## Chạy backend

```bash
npm install
cp apps/api/.env.example apps/api/.env   # điền MONGODB_URI, JWT_SECRET
npm run dev:api
```

Tạo admin đầu tiên: `npm run create-admin -w apps/api -- <phone> <password> "<name>"`. Chạy test: `npm test -w apps/api`.

Danh sách endpoint: [docs/api.md](docs/api.md).

## Server đang chạy

API (nhánh `develop`, tự deploy khi push): https://sportbook-api-opcw.onrender.com — kiểm tra: `/health`.

## Chạy app mobile

```bash
npm run dev:web      # chạy trên trình duyệt
npm run dev:mobile   # Expo dev server, bấm "a" để mở máy ảo Android
```

Chi tiết: [apps/mobile/README.md](apps/mobile/README.md).

## Lộ trình

- [x] Thiết kế database
- [ ] UI/UX trên Figma
- [ ] Backend API
  - [x] Authentication + Users
  - [x] Sân, sân con, bảng giá, lịch trống
  - [x] Đặt sân (trả tại sân), hủy, chủ sân xác nhận
  - [x] Đánh giá sân, thông báo (trong app + Expo push), chữ ký upload Cloudinary
  - [x] Mã khuyến mãi, báo cáo doanh thu, giới hạn gọi API
  - [x] Quên mật khẩu qua email, xóa tài khoản
- [ ] Mobile app
  - [x] Đăng nhập / đăng ký (chạy được trên web và Android)
  - [x] Danh sách sân, chi tiết sân, lịch trống theo ngày
  - [x] Chọn giờ và đặt sân, lịch đặt của tôi, màn hình chủ sân xác nhận
  - [x] Chủ sân: đăng ký sân (lấy vị trí GPS), sân con, bảng giá; admin duyệt sân
  - [x] Bản đồ + tìm sân gần tôi, chỉ đường, ảnh sân, đánh giá, thông báo
  - [x] Mã khuyến mãi khi đặt sân, báo cáo doanh thu, lịch trống cập nhật tức thì, icon app
  - [x] Sửa hồ sơ, đổi/quên mật khẩu, xóa tài khoản, chính sách quyền riêng tư, điều khoản
- [ ] Thanh toán online (PayOS)
- [ ] Build APK / Google Play: xem [docs/release.md](docs/release.md)
- [ ] Admin + Owner portal
- [ ] Bản đồ, thông báo, thanh toán
- [ ] Kiểm thử + phát hành Google Play
