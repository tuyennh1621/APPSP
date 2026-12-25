import rateLimit from "express-rate-limit";

const message = (text: string) => ({ message: text });

/** Đăng nhập / đăng ký / refresh: chống dò mật khẩu và tạo tài khoản hàng loạt. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: message("Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút."),
});

/** Đặt sân, xem trước mã giảm giá: giới hạn theo tài khoản (hoặc IP nếu chưa đăng nhập). */
export const bookingLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id ?? req.ip ?? "anon",
  message: message("Bạn đã thao tác đặt sân quá nhiều lần. Vui lòng thử lại sau."),
});

/** Giới hạn chung cho toàn bộ API. */
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: message("Quá nhiều yêu cầu, vui lòng thử lại sau."),
});
