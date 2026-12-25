# Phát hành app Android

App dùng **EAS Build** của Expo: build trên cloud, không cần cài Android Studio.

## Chuẩn bị (một lần)

1. Tạo tài khoản miễn phí tại https://expo.dev
2. Cài và đăng nhập EAS CLI:
   ```bash
   npm install -g eas-cli
   eas login
   ```
3. Gắn app vào project trên Expo (lệnh này ghi `extra.eas.projectId` vào `app.json`, cần cho push notification):
   ```bash
   cd apps/mobile
   eas init
   ```
   Commit thay đổi của `app.json` sau bước này.

## Build APK để cài thử (gửi file cho người khác cài)

```bash
cd apps/mobile
eas build --platform android --profile preview
```

Xong khoảng 10–20 phút, EAS trả về link tải file `.apk` và mã QR. Mở link trên điện thoại Android để cài (cho phép "Cài ứng dụng từ nguồn không xác định").

## Bật push notification trên Android

Push trên Android đi qua Firebase Cloud Messaging:

1. Tạo project tại https://console.firebase.google.com, thêm app Android với package `com.bookingsport.app`.
2. Project settings → Service accounts → **Generate new private key** (file JSON).
3. Tải lên EAS:
   ```bash
   eas credentials --platform android
   ```
   Chọn *Google Service Account Key for Push Notifications (FCM V1)* và chọn file JSON vừa tải.
4. Build lại APK. Lần đầu mở app sau khi đăng nhập, app sẽ xin quyền thông báo.

## Đưa lên Google Play

1. Tạo tài khoản https://play.google.com/console (phí 25 USD một lần), tạo app mới "Booking Sport".
2. Build bản phát hành (file `.aab`, số phiên bản tự tăng):
   ```bash
   eas build --platform android --profile production
   ```
3. Gửi lên Play Console (track *internal testing*):
   ```bash
   eas submit --platform android --profile production
   ```
   Lần đầu cần tạo Google Service Account cho Play Console theo hướng dẫn mà EAS in ra.
4. Trên Play Console điền: mô tả app, ảnh chụp màn hình, chính sách quyền riêng tư, phân loại nội dung, rồi đẩy từ internal testing lên production.

## Cập nhật nhanh không cần build lại (tùy chọn)

Sửa giao diện/logic JS có thể đẩy bằng `eas update` mà không phải lên lại Google Play. Cần thêm `expo-updates` và cấu hình channel; làm khi app đã có người dùng.
