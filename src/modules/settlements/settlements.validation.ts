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

export const createSettlementSchema = z
  .object({
    fromUserId: z.string().uuid("ผู้ชำระคืนไม่ถูกต้อง").optional(),
    toUserId: z.string().uuid("กรุณาเลือกผู้รับเงินคืน"),
    amount: positiveDecimalSchema,
    paymentMethod: z
      .enum(["CASH", "BANK_TRANSFER", "CARD", "OTHER"])
      .default("BANK_TRANSFER"),
    note: z
      .string()
      .trim()
      .max(500)
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
  });

export const rejectSettlementSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "กรุณาระบุเหตุผลการปฏิเสธอย่างน้อย 3 ตัวอักษร")
    .max(500),
});

export type CreateSettlementInput = z.infer<typeof createSettlementSchema>;
