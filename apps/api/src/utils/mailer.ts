import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../config/env";
import { HttpError } from "./errors";

let transport: Transporter | null = null;

export const isMailConfigured = () => !!(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);

function getTransport() {
  if (!isMailConfigured()) throw new HttpError(503, "Máy chủ chưa cấu hình gửi email nên chưa đặt lại mật khẩu được");
  transport ??= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT ?? 465,
    secure: (env.SMTP_PORT ?? 465) === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
  return transport;
}

export async function sendMail(to: string, subject: string, text: string, html?: string) {
  await getTransport().sendMail({
    from: env.EMAIL_FROM || `Booking Sport <${env.SMTP_USER}>`,
    to,
    subject,
    text,
    html,
  });
}
