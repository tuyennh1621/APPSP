import { LegalPage } from '@/components/legal-page';
import { SUPPORT_CONTACT } from '@/lib/config';

export default function PrivacyScreen() {
  return (
    <LegalPage
      title="Chính sách quyền riêng tư"
      updated="25/12/2026"
      intro="Booking Sport là ứng dụng đặt sân thể thao, kết nối người chơi với chủ sân. Trang này giải thích chúng tôi thu thập dữ liệu gì, dùng vào việc gì và bạn có những quyền gì đối với dữ liệu của mình."
      sections={[
        {
          heading: '1. Dữ liệu chúng tôi thu thập',
          paragraphs: [
            '• Thông tin tài khoản: họ tên, số điện thoại, email (nếu bạn nhập) và mật khẩu (chỉ lưu dạng đã mã hóa một chiều, không ai đọc được).',
            '• Lịch sử đặt sân: sân, ngày giờ, số tiền, mã khuyến mãi đã dùng, ghi chú bạn gửi chủ sân, trạng thái lượt đặt.',
            '• Đánh giá bạn viết về sân.',
            '• Vị trí: chỉ khi bạn bấm "Gần tôi" (để sắp xếp sân theo khoảng cách) hoặc khi chủ sân bấm "Lấy vị trí hiện tại" để định vị sân. Vị trí của người chơi không được lưu lên máy chủ.',
            '• Ảnh sân do chủ sân tải lên.',
            '• Mã thiết bị để gửi thông báo đẩy (nếu bạn cho phép thông báo).',
          ],
        },
        {
          heading: '2. Mục đích sử dụng',
          paragraphs: [
            '• Tạo và quản lý tài khoản, đăng nhập, đặt lại mật khẩu (gửi mã qua email).',
            '• Xử lý đặt sân: giữ giờ, chống đặt trùng, gửi thông báo khi lượt đặt được xác nhận hoặc bị hủy.',
            '• Hiển thị đánh giá và điểm trung bình của sân.',
            '• Giúp chủ sân quản lý lịch đặt và xem báo cáo doanh thu của sân mình.',
            '• Bảo vệ hệ thống: giới hạn số lần thao tác để chống dò mật khẩu và giữ chỗ ảo.',
            'Chúng tôi không bán dữ liệu cá nhân và không dùng dữ liệu của bạn cho quảng cáo.',
          ],
        },
        {
          heading: '3. Ai được xem dữ liệu của bạn',
          paragraphs: [
            '• Chủ sân: khi bạn đặt sân, chủ sân đó thấy họ tên, số điện thoại và ghi chú của bạn để liên hệ và xác nhận lượt đặt.',
            '• Người dùng khác: chỉ thấy đánh giá của bạn với tên rút gọn (ví dụ "Tuyến N.").',
            '• Nhà cung cấp dịch vụ kỹ thuật lưu trữ và vận hành hệ thống thay chúng tôi: MongoDB Atlas (cơ sở dữ liệu), Render (máy chủ), Cloudinary (ảnh sân), Expo (gửi thông báo đẩy), nhà cung cấp email (gửi mã đặt lại mật khẩu). Các bên này chỉ xử lý dữ liệu để cung cấp dịch vụ cho ứng dụng.',
            '• Cơ quan nhà nước có thẩm quyền khi pháp luật yêu cầu.',
          ],
        },
        {
          heading: '4. Lưu trữ và bảo mật',
          paragraphs: [
            '• Dữ liệu được truyền qua kết nối mã hóa (HTTPS). Mật khẩu được băm bằng thuật toán scrypt.',
            '• Thông báo trong ứng dụng tự xóa sau 90 ngày.',
            '• Dữ liệu tài khoản được giữ đến khi bạn xóa tài khoản.',
          ],
        },
        {
          heading: '5. Quyền của bạn',
          paragraphs: [
            '• Xem và sửa họ tên, email trong mục Tài khoản → Sửa hồ sơ.',
            '• Rút lại quyền vị trí, ảnh, thông báo bất cứ lúc nào trong cài đặt điện thoại.',
            '• Xóa tài khoản ngay trong ứng dụng: Tài khoản → Sửa hồ sơ → Xóa tài khoản. Khi xóa, họ tên, số điện thoại, email, thông báo và mã thiết bị bị xóa vĩnh viễn; các lượt đặt sắp tới bị hủy; lịch sử đặt sân đã qua và đánh giá được giữ ở dạng ẩn danh để sổ sách của chủ sân không bị sai.',
            `• Nếu không vào được ứng dụng, bạn có thể yêu cầu xóa tài khoản hoặc hỏi về dữ liệu của mình qua ${SUPPORT_CONTACT}.`,
          ],
        },
        {
          heading: '6. Trẻ em',
          paragraphs: ['Ứng dụng dành cho người từ 16 tuổi trở lên. Người dưới 16 tuổi cần có sự đồng ý của cha mẹ hoặc người giám hộ.'],
        },
        {
          heading: '7. Thay đổi chính sách',
          paragraphs: ['Khi chính sách thay đổi, chúng tôi cập nhật ngày ở đầu trang và thông báo trong ứng dụng nếu thay đổi quan trọng.'],
        },
        {
          heading: '8. Liên hệ',
          paragraphs: [`Mọi câu hỏi về quyền riêng tư, vui lòng liên hệ qua ${SUPPORT_CONTACT}.`],
        },
      ]}
    />
  );
}
