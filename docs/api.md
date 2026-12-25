# Booking Sport API

Base URL: `/api`. Dữ liệu JSON. Endpoint cần đăng nhập gửi header `Authorization: Bearer <accessToken>`.

Lỗi trả về dạng `{ "message": "..." }`; lỗi validate trả 400 kèm `issues` (Zod).

## Authentication — `/api/auth`

| Method | Path | Auth | Body | Kết quả |
|---|---|---|---|---|
| POST | `/register` | – | `name, phone, password, email?` | 201 `AuthResponse` |
| POST | `/login` | – | `phone, password` | `AuthResponse` |
| POST | `/refresh` | – | `refreshToken` | `AuthResponse` (token mới) |
| POST | `/logout-all` | ✓ | – | 204, thu hồi mọi refresh token |
| POST | `/change-password` | ✓ | `currentPassword, newPassword` | `AuthResponse`, các thiết bị khác bị đăng xuất |

`AuthResponse = { user: PublicUser, accessToken, refreshToken }`

Quy tắc:
- Số điện thoại VN, chấp nhận `0…`, `84…`, `+84…`, có thể có dấu cách/chấm; lưu chuẩn hóa `0xxxxxxxxx`.
- Mật khẩu ≥ 8 ký tự, có chữ và số. Băm bằng scrypt (có sẵn trong Node).
- Access token sống 15 phút, refresh token 30 ngày (đổi qua `ACCESS_TOKEN_TTL`, `REFRESH_TOKEN_TTL`).
- Mỗi user có `tokenVersion`; tăng khi logout-all, đổi mật khẩu, admin khóa hoặc đổi quyền → refresh token cũ bị từ chối.
- Đăng ký luôn là `customer`. Quyền `owner`/`admin` do admin cấp.
- Đăng nhập sai số điện thoại hay sai mật khẩu đều trả cùng một thông báo, tránh dò tài khoản.

Luồng ở app mobile: lưu 2 token trong `expo-secure-store`; khi API trả 401 thì gọi `/auth/refresh` một lần rồi gửi lại request, refresh cũng lỗi thì về màn hình đăng nhập.

## Users — `/api/users` (đều cần đăng nhập)

| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/me` | mọi user | Thông tin tài khoản |
| PATCH | `/me` | mọi user | Sửa `name, email, avatarUrl` |
| DELETE | `/me` | mọi user | Xóa tài khoản `{ password }`: hủy lượt đặt sắp tới, ẩn sân (nếu là chủ sân), xóa tên/SĐT/email/thông báo/push token; lịch sử và đánh giá giữ ở dạng ẩn danh |
| POST | `/me/fcm-tokens` | mọi user | Đăng ký FCM token `{ token }` để nhận push |
| DELETE | `/me/fcm-tokens` | mọi user | Gỡ FCM token khi đăng xuất |
| GET | `/` | admin | Danh sách, lọc `q, role, status, page, limit` |
| PATCH | `/:id` | admin | Đổi `role` (customer/owner/admin) hoặc `status` (active/blocked) |

Tạo admin đầu tiên:

```bash
npm run create-admin -w apps/api -- 0912345678 MatKhau123 "Quản trị viên"
```

## Sân, sân con, bảng giá

| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/sports` | – | Danh sách môn |
| POST | `/sports` | admin | Thêm môn `{ name, icon? }` |
| GET | `/venues` | – | Sân đang hoạt động. Lọc `q, sportId`; gửi `lat, lng, radiusKm` để tìm gần nhất (kèm `distanceM`). Có `page, limit` |
| GET | `/venues/:id` | – | Chi tiết + danh sách sân con. Sân chưa duyệt chỉ chủ sân/admin xem được |
| GET | `/owner/venues?status=` | owner, admin | Sân của tôi (lọc `pending\|active\|hidden`); admin thấy tất cả |
| POST | `/venues` | mọi user đã đăng nhập | Đăng ký sân `{ name, address, lat, lng, sportIds?, openTime?, closeTime?, images?, description?, phone? }`. Khách hàng đăng ký sân đầu tiên sẽ thành `owner` (app gọi `/auth/refresh` để nhận quyền mới). Owner tạo → `pending` (tối đa 3 sân chờ duyệt), admin tạo → `active` |
| PATCH | `/venues/:id` | chủ sân, admin | Sửa thông tin (đổi vị trí phải gửi cả `lat` và `lng`) |
| PATCH | `/venues/:id/status` | admin | Duyệt/ẩn: `{ status: pending\|active\|hidden }` |
| POST | `/venues/:id/courts` | chủ sân, admin | Thêm sân con `{ name, sportId, status? }` |
| PATCH | `/courts/:id` | chủ sân, admin | Sửa sân con; `status: maintenance` để tạm khóa |
| GET | `/courts/:id/pricing-rules` | – | Bảng giá |
| PUT | `/courts/:id/pricing-rules` | chủ sân, admin | Thay toàn bộ bảng giá `{ rules: [{ daysOfWeek, startTime, endTime, slotMinutes, price }] }` |

Quy tắc bảng giá:
- `daysOfWeek`: 0 = Chủ nhật … 6 = Thứ 7. `slotMinutes`: 30, 60, 90 hoặc 120.
- Khung giờ phải chia hết cho độ dài slot, nằm trong giờ mở cửa của sân, và không chồng nhau trong cùng một ngày (17:00–22:00 nối tiếp 05:00–17:00 thì hợp lệ).
- Giá tính theo mỗi slot (lượt), đơn vị VND.

Dữ liệu mẫu: đặt `SEED_DEMO=true` thì khi khởi động server tạo 5 môn và 5 sân mẫu (tên bắt đầu bằng "Demo –"). Chạy lại không tạo trùng.

## Bookings

| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/courts/:courtId/availability?date=YYYY-MM-DD` | – | Lịch trống `[{ slot, end, price, available }]`; slot đã qua giờ (giờ VN) và sân bảo trì coi như không trống |
| POST | `/bookings` | ✓ | Đặt sân `{ courtId, date, slots[], paymentMethod?: "pay_at_venue", note? }`. Trùng slot → 409 |
| GET | `/bookings/me?scope=upcoming\|past\|all` | ✓ | Lịch đặt của tôi |
| GET | `/bookings/:id` | người đặt, chủ sân, admin | Chi tiết; có `canCancel`, `canConfirm` theo người xem |
| POST | `/bookings/:id/confirm` | chủ sân, admin | Xác nhận booking trả tại sân |
| POST | `/bookings/:id/cancel` | người đặt, chủ sân, admin | Hủy `{ reason? }`, nhả slot ngay |
| GET | `/owner/bookings?date&venueId&status` | owner, admin | Lịch đặt các sân mình quản lý (admin: tất cả), kèm tên + SĐT khách |

Quy tắc:
- Các slot trong một lượt đặt phải cùng sân con và liền nhau; đặt trước tối đa 30 ngày (`BOOKING_MAX_DAYS_AHEAD`).
- **Trả tại sân**: booking "Chờ xác nhận", giữ chỗ tới khi chủ sân xác nhận hoặc từ chối (không tự hết hạn). Mỗi khách tối đa 3 lượt đang chờ (`MAX_PENDING_BOOKINGS`).
- Khách hủy: đang chờ thì hủy được tới giờ chơi; đã xác nhận phải trước giờ chơi ít nhất 2 tiếng (`CANCEL_BEFORE_MINUTES`). Chủ sân hủy được tới khi hết giờ chơi.
- Thanh toán online chưa mở (trả 400).
- Booking đã xác nhận mà hết giờ chơi hiển thị là "Đã chơi" (`completed`).
- `ADMIN_PHONES=0912...,0987...`: khi server khởi động, nâng các SĐT đã đăng ký lên admin.

## Đánh giá

| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/venues/:id/reviews?page&limit` | – | `{ summary: { ratingAvg, ratingCount, distribution[1..5 sao] }, items }`. Tên người đánh giá rút gọn (vd. "Tuyến N.") |
| POST | `/bookings/:id/review` | người đặt | `{ rating: 1–5, comment? }`. Chỉ khi lượt đặt đã xác nhận và đã hết giờ chơi; mỗi lượt đặt một đánh giá |
| POST | `/reviews/:id/reply` | chủ sân, admin | `{ text }`, phản hồi một lần |

`BookingDto` có thêm `canReview` và `reviewRating`. Điểm trung bình của sân (`ratingAvg`, `ratingCount`) tự cập nhật.

## Thông báo

| Method | Path | Mô tả |
|---|---|---|
| GET | `/notifications?page&limit` | Danh sách + số chưa đọc |
| GET | `/notifications/unread-count` | `{ unread }` (app hỏi mỗi 30 giây) |
| POST | `/notifications/read` | `{ ids? }`; bỏ trống = đọc tất cả |
| POST / DELETE | `/users/me/push-tokens` | `{ token: "ExponentPushToken[...]" }` đăng ký / gỡ push |

Sự kiện tạo thông báo: có lượt đặt mới (→ chủ sân), xác nhận (→ khách), hủy (→ bên còn lại), sân được duyệt (→ chủ sân), đánh giá mới (→ chủ sân). Thông báo luôn lưu trong app (xem được cả trên web) và đẩy push qua Expo tới điện thoại đã đăng ký. Tự xóa sau 90 ngày.

Push chỉ hoạt động trên bản build có EAS projectId (`eas build`); Expo Go trên Android và bản web không nhận push nhưng vẫn thấy thông báo trong app.

## Upload ảnh

| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/uploads/signature` | owner, admin | Chữ ký để app upload thẳng lên Cloudinary (thư mục `booking-sport/venues`). Trả 503 nếu chưa cấu hình `CLOUDINARY_*` |

App upload ảnh lên `https://api.cloudinary.com/v1_1/<cloud>/image/upload`, rồi lưu link vào `images` của sân (PATCH `/venues/:id`). Ảnh đầu tiên là ảnh bìa.

## Bản đồ

App dùng bản đồ OpenStreetMap (Leaflet + tile CARTO Voyager), không cần API key. "Gần tôi" gọi `/venues?lat&lng&radiusKm=50`, kết quả có `distanceM`. Nút "Chỉ đường" mở Google Maps.

## Khuyến mãi

| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| POST | `/promotions/preview` | ✓ | `{ code, courtId, date, slots[] }` → `{ code, name, totalPrice, discount, finalPrice }` hoặc 400 kèm lý do |
| GET | `/owner/promotions` | owner, admin | Mã của các sân mình (admin: tất cả), kèm `state`: scheduled/running/ended/exhausted/disabled |
| POST | `/promotions` | owner, admin | `{ code, name, type: percent\|fixed, value, maxDiscount?, minOrder?, venueId?, startsAt, endsAt, usageLimit?, perUserLimit? }`. Không có `venueId` = mọi sân (chỉ admin) |
| PATCH | `/promotions/:id` | owner, admin | `{ name?, endsAt?, usageLimit?, active? }` |

Đặt sân kèm `promotionCode`: server kiểm tra lại mã, trừ lượt trong cùng transaction (an toàn khi nhiều người dùng cùng lúc), lưu `discount`, `finalPrice`, `promotionCode`. Hủy lượt đặt thì hoàn lượt dùng. Giảm theo % làm tròn xuống 1.000đ.

## Báo cáo

| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/owner/reports/revenue?from&to&venueId` | owner, admin | Doanh thu (lượt đã xác nhận), doanh thu chờ, giảm giá, số lượt theo trạng thái, tỉ lệ hủy, giờ đã bán, tỉ lệ lấp đầy; chia theo ngày, theo sân, top sân con, theo giờ. Tối đa 92 ngày |

Tỉ lệ lấp đầy = số khung đã bán / số khung mở bán theo bảng giá, chỉ tính tới hôm nay.

## Thời gian thực

Socket.IO cùng địa chỉ API. App gửi `court:join { courtId, date }` khi xem lịch sân; server phát `court:updated { courtId, date }` khi có người đặt/hủy/xác nhận, app tải lại lịch trống.

## Giới hạn gọi API

- Toàn API: 300 yêu cầu/phút mỗi IP.
- Đăng ký/đăng nhập/refresh: 30 lần/15 phút mỗi IP.
- Đặt sân, xem trước mã: 60 lần/giờ mỗi tài khoản.
Vượt giới hạn trả 429 với thông báo tiếng Việt.

## Trang công khai

- Chính sách quyền riêng tư: `https://sportbook-web-opcw.onrender.com/privacy`
- Điều khoản sử dụng: `https://sportbook-web-opcw.onrender.com/terms`

Dùng hai link này khi khai báo trên Google Play (Privacy policy, Data deletion). Email hỗ trợ hiển thị trên hai trang lấy từ `EXPO_PUBLIC_SUPPORT_EMAIL`.
