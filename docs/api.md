# SportBook API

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
| POST | `/me/fcm-tokens` | mọi user | Đăng ký FCM token `{ token }` để nhận push |
| DELETE | `/me/fcm-tokens` | mọi user | Gỡ FCM token khi đăng xuất |
| GET | `/` | admin | Danh sách, lọc `q, role, status, page, limit` |
| PATCH | `/:id` | admin | Đổi `role` (customer/owner/admin) hoặc `status` (active/blocked) |

Tạo admin đầu tiên:

```bash
npm run create-admin -w apps/api -- 0912345678 MatKhau123 "Quản trị viên"
```

## Bookings

| Method | Path | Auth | Mô tả |
|---|---|---|---|
| GET | `/courts/:courtId/availability?date=YYYY-MM-DD` | – | Lịch trống của sân |
| POST | `/bookings` | ✓ | Đặt sân `{ courtId, date, slots[] }`, trùng slot trả 409 |
| POST | `/bookings/:id/cancel` | ✓ | Hủy sân `{ reason? }` |
