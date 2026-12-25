import { z } from "zod";

const positiveDecimalSchema = z
  .union([z.string(), z.number()])
  .transform((val) => String(val).trim())
  .refine(
    (val) => /^\d+(\.\d{1,2})?$/.test(val) && Number(val) > 0,
    "จำนวนเงินต้องมากกว่า 0 และทศนิยมไม่เกิน 2 ตำแหน่ง"
  )
  .transform((val) => {
    const [whole, frac = ""] = val.split(".");
    return `${whole}.${frac.padEnd(2, "0")}`;
  });

export const createCategorySchema = z.object({
  name: z.string().trim().min(2, "ชื่อหมวดต้องมีอย่างน้อย 2 ตัวอักษร").max(120),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "รหัสหมวดต้องมีอย่างน้อย 2 ตัวอักษร")
    .max(40)
    .regex(/^[A-Z0-9_-]+$/, "รหัสหมวดใช้ได้เฉพาะตัวอักษรอังกฤษ ตัวเลข - และ _"),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .default("#D96C91"),
});

export const createExpenseSchema = z.object({
  categoryId: z.string().uuid("กรุณาเลือกหมวดค่าใช้จ่าย"),
  amount: positiveDecimalSchema,
  incurredAt: z.string().datetime().optional(),
  description: z
    .string()
    .trim()
    .min(2, "กรุณาระบุรายละเอียดรายจ่าย")
    .max(500),
  vendorName: z
    .string()
    .trim()
    .max(160)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  paidByUserId: z.string().uuid("ผู้จ่ายเงินไม่ถูกต้อง").optional(),
  paymentMethod: z
    .enum(["CASH", "BANK_TRANSFER", "CARD", "OTHER"])
    .default("BANK_TRANSFER"),
});

export const reverseTransactionSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "กรุณาระบุเหตุผลการกลับรายการอย่างน้อย 3 ตัวอักษร")
    .max(500),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
