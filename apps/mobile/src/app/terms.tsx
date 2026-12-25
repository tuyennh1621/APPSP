import { LegalPage } from '@/components/legal-page';
import { SUPPORT_CONTACT } from '@/lib/config';

export default function TermsScreen() {
  return (
    <LegalPage
      title="Điều khoản sử dụng"
      updated="25/12/2026"
      intro="Khi đăng ký và sử dụng Booking Sport, bạn đồng ý với các điều khoản dưới đây."
      sections={[
        {
          heading: '1. Vai trò của Booking Sport',
          paragraphs: [
            'Booking Sport là nền tảng giúp người chơi tìm sân và đặt giờ, giúp chủ sân quản lý lịch và bảng giá. Chủ sân chịu trách nhiệm về sân, giá, chất lượng dịch vụ và việc thu tiền khi khách chọn "Trả tại sân".',
          ],
        },
        {
          heading: '2. Tài khoản',
          paragraphs: [
            '• Mỗi số điện thoại đăng ký một tài khoản. Bạn chịu trách nhiệm giữ bí mật mật khẩu.',
            '• Thông tin đăng ký phải chính xác để chủ sân liên hệ được khi cần.',
            '• Chúng tôi có thể khóa tài khoản giả mạo, đặt sân ảo hàng loạt hoặc có hành vi gây hại cho người khác.',
          ],
        },
        {
          heading: '3. Đặt sân và hủy sân',
          paragraphs: [
            '• Lượt đặt "Trả tại sân" ở trạng thái "Chờ xác nhận" cho tới khi chủ sân xác nhận. Giờ đó được giữ cho bạn trong thời gian chờ.',
            '• Mỗi tài khoản có tối đa 3 lượt đặt đang chờ xác nhận cùng lúc.',
            '• Bạn hủy được lượt đang chờ xác nhận tới trước giờ chơi; lượt đã xác nhận phải hủy trước giờ chơi ít nhất 2 tiếng. Sau thời hạn đó, vui lòng liên hệ trực tiếp chủ sân.',
            '• Chủ sân có thể từ chối hoặc hủy lượt đặt kèm lý do; bạn sẽ nhận được thông báo.',
            '• Giá hiển thị là giá theo bảng giá của chủ sân tại thời điểm đặt. Mã khuyến mãi có điều kiện riêng ghi trong mã.',
          ],
        },
        {
          heading: '4. Dành cho chủ sân',
          paragraphs: [
            '• Thông tin sân, ảnh, bảng giá phải đúng sự thật. Sân mới hiển thị cho khách sau khi được duyệt.',
            '• Chủ sân xác nhận hoặc từ chối lượt đặt kịp thời và phục vụ đúng giờ đã xác nhận.',
            '• Chủ sân chỉ dùng thông tin liên hệ của khách cho việc phục vụ lượt đặt.',
          ],
        },
        {
          heading: '5. Đánh giá',
          paragraphs: [
            'Đánh giá phải dựa trên trải nghiệm thật của lượt đặt đã chơi, không chứa nội dung xúc phạm, quảng cáo hay thông tin cá nhân của người khác. Chúng tôi có thể ẩn đánh giá vi phạm.',
          ],
        },
        {
          heading: '6. Giới hạn trách nhiệm',
          paragraphs: [
            'Chúng tôi cố gắng để ứng dụng hoạt động liên tục và chính xác nhưng không bảo đảm không có gián đoạn. Tranh chấp về chất lượng sân, giá hoặc tiền thanh toán tại sân được giải quyết giữa khách và chủ sân; chúng tôi sẽ hỗ trợ cung cấp lịch sử lượt đặt khi cần.',
          ],
        },
        {
          heading: '7. Liên hệ',
          paragraphs: [`Góp ý hoặc khiếu nại, vui lòng liên hệ qua ${SUPPORT_CONTACT}.`],
        },
      ]}
    />
  );
}
