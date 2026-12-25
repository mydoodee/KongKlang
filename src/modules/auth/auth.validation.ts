import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("รูปแบบอีเมลไม่ถูกต้อง")
  .max(255, "อีเมลต้องยาวไม่เกิน 255 ตัวอักษร");

export const passwordSchema = z
  .string()
  .min(8, "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร")
  .max(128, "รหัสผ่านต้องยาวไม่เกิน 128 ตัวอักษร")
  .refine(
    (value) => /[A-Za-z]/.test(value) && /\d/.test(value),
    "รหัสผ่านต้องประกอบด้วยตัวอักษรภาษาอังกฤษและตัวเลขอย่างน้อยอย่างละ 1 ตัว"
  );

export const displayNameSchema = z
  .string()
  .trim()
  .min(2, "ชื่อที่แสดงต้องมีอย่างน้อย 2 ตัวอักษร")
  .max(120, "ชื่อที่แสดงต้องยาวไม่เกิน 120 ตัวอักษร");

export const inviteTokenSchema = z
  .string()
  .trim()
  .min(1)
  .max(256)
  .optional();

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: displayNameSchema,
  inviteToken: inviteTokenSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "กรุณากรอกรหัสผ่าน").max(128),
  inviteToken: inviteTokenSchema,
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, "ลิงก์รีเซ็ตรหัสผ่านไม่ถูกต้อง"),
  newPassword: passwordSchema,
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(16, "ลิงก์ยืนยันอีเมลไม่ถูกต้อง"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;
