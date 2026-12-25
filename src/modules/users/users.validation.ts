import { z } from "zod";
import { displayNameSchema } from "@/modules/auth/auth.validation";

export const updateProfileSchema = z.object({
  displayName: displayNameSchema,
  phone: z
    .string()
    .trim()
    .max(32, "เบอร์โทรต้องยาวไม่เกิน 32 ตัวอักษร")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  avatarUrl: z
    .string()
    .trim()
    .url("ลิงก์รูปโปรไฟล์ไม่ถูกต้อง")
    .max(500)
    .optional()
    .or(z.literal(""))
    .transform((v) => (v && v.length > 0 ? v : null)),
  locale: z.enum(["th", "en"]).default("th"),
  timezone: z.string().trim().min(2).max(64).default("Asia/Bangkok"),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
