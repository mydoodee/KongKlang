import { logger } from "@/lib/logger";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface EmailDeliveryResult {
  delivered: boolean;
  provider: "resend" | "dev-console";
  previewUrl?: string;
}

export interface EmailProvider {
  send(message: EmailMessage, previewUrl?: string): Promise<EmailDeliveryResult>;
}

class ResendEmailProvider implements EmailProvider {
  constructor(
    private readonly apiKey: string,
    private readonly from: string
  ) {}

  async send(message: EmailMessage): Promise<EmailDeliveryResult> {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: this.from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
    });

    if (!response.ok) {
      logger.error("Failed to send email via Resend", {
        status: response.status,
      });
      return { delivered: false, provider: "resend" };
    }

    return { delivered: true, provider: "resend" };
  }
}

class DevConsoleEmailProvider implements EmailProvider {
  async send(
    message: EmailMessage,
    previewUrl?: string
  ): Promise<EmailDeliveryResult> {
    if (process.env.NODE_ENV === "development") {
      logger.info("Dev email generated (no RESEND_API_KEY configured)", {
        to: message.to,
        subject: message.subject,
      });
    }
    return {
      delivered: true,
      provider: "dev-console",
      previewUrl: process.env.NODE_ENV === "development" ? previewUrl : undefined,
    };
  }
}

export function getEmailProvider(): EmailProvider {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "KongKlang <no-reply@kongklang.app>";
  if (apiKey && apiKey.trim().length > 0) {
    return new ResendEmailProvider(apiKey.trim(), from);
  }
  return new DevConsoleEmailProvider();
}

export function buildVerifyEmailMessage(params: {
  to: string;
  displayName: string;
  verifyUrl: string;
}): EmailMessage {
  return {
    to: params.to,
    subject: "ยืนยันอีเมลสำหรับบัญชี KongKlang (กองกลาง)",
    text: `สวัสดีคุณ ${params.displayName}\n\nกรุณายืนยันอีเมลของคุณเพื่อใช้งาน KongKlang:\n${params.verifyUrl}\n\nลิงก์นี้จะหมดอายุภายใน 24 ชั่วโมง`,
    html: `<div style="font-family:sans-serif;color:#382D32;background:#FFF9FA;padding:24px;border-radius:16px;border:1px solid #F0E4E8;">
      <h2 style="color:#D96C91;margin-top:0;">ยินดีต้อนรับสู่ KongKlang (กองกลาง)</h2>
      <p>สวัสดีคุณ ${params.displayName}</p>
      <p>กรุณากดปุ่มด้านล่างเพื่อยืนยันอีเมลของคุณ (ลิงก์หมดอายุภายใน 24 ชั่วโมง)</p>
      <p style="margin:24px 0;"><a href="${params.verifyUrl}" style="background:#D96C91;color:#FFFFFF;padding:12px 24px;border-radius:12px;text-decoration:none;font-weight:600;">ยืนยันอีเมล</a></p>
      <p style="font-size:12px;color:#82747A;">หากคุณไม่ได้สมัครบัญชีนี้ สามารถละเว้นอีเมลฉบับนี้ได้</p>
    </div>`,
  };
}

export function buildPasswordResetMessage(params: {
  to: string;
  displayName: string;
  resetUrl: string;
}): EmailMessage {
  return {
    to: params.to,
    subject: "ตั้งรหัสผ่านใหม่ — KongKlang (กองกลาง)",
    text: `สวัสดีคุณ ${params.displayName}\n\nคุณได้ขอตั้งรหัสผ่านใหม่สำหรับ KongKlang:\n${params.resetUrl}\n\nลิงก์นี้จะหมดอายุภายใน 1 ชั่วโมง`,
    html: `<div style="font-family:sans-serif;color:#382D32;background:#FFF9FA;padding:24px;border-radius:16px;border:1px solid #F0E4E8;">
      <h2 style="color:#D96C91;margin-top:0;">ตั้งรหัสผ่านใหม่</h2>
      <p>สวัสดีคุณ ${params.displayName}</p>
      <p>กรุณากดปุ่มด้านล่างเพื่อตั้งรหัสผ่านใหม่ (ลิงก์หมดอายุภายใน 1 ชั่วโมง)</p>
      <p style="margin:24px 0;"><a href="${params.resetUrl}" style="background:#D96C91;color:#FFFFFF;padding:12px 24px;border-radius:12px;text-decoration:none;font-weight:600;">ตั้งรหัสผ่านใหม่</a></p>
      <p style="font-size:12px;color:#82747A;">หากคุณไม่ได้ทำรายการนี้ กรุณาละเว้นอีเมลฉบับนี้</p>
    </div>`,
  };
}
