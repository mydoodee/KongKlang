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

export const createContributionSchema = z.object({
  mode: z.enum(["DIRECT_CONFIRM", "SUBMIT_REQUEST"]).default("SUBMIT_REQUEST"),
  contributorUserId: z.string().uuid("ผู้สมทบไม่ถูกต้อง").optional(),
  type: z
    .enum(["MEMBER_CONTRIBUTION", "INITIAL_FUND", "REFUND", "OTHER"])
    .default("MEMBER_CONTRIBUTION"),
  amount: positiveDecimalSchema,
  paymentMethod: z
    .enum(["CASH", "BANK_TRANSFER", "CARD", "OTHER"])
    .default("BANK_TRANSFER"),
  receivedAt: z.string().datetime().optional(),
  note: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const rejectContributionSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "กรุณาระบุเหตุผลการปฏิเสธอย่างน้อย 3 ตัวอักษร")
    .max(500),
});

export type CreateContributionInput = z.infer<typeof createContributionSchema>;
