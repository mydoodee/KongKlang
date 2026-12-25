import { z } from "zod";
import { toMinorUnits } from "@/lib/money";

const isoDateOnlyRegex = /^\d{4}-\d{2}-\d{2}$/;

const optionalDateSchema = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined))
  .refine(
    (v) => v === undefined || isoDateOnlyRegex.test(v),
    "รูปแบบวันที่ต้องเป็น YYYY-MM-DD"
  );

export const reportQuerySchema = z
  .object({
    from: optionalDateSchema,
    to: optionalDateSchema,
  })
  .refine(
    (data) => !data.from || !data.to || data.from <= data.to,
    "วันที่เริ่มต้นต้องไม่มากกว่าวันที่สิ้นสุด"
  );

export const reportExportQuerySchema = reportQuerySchema.and(
  z.object({
    format: z.enum(["csv", "xlsx"]).default("csv"),
  })
);

export const closeFundSchema = z.object({
  actualCashBalance: z
    .string()
    .trim()
    .min(1, "กรุณาระบุยอดเงินคงเหลือจริงที่นับได้")
    .refine((val) => {
      try {
        toMinorUnits(val);
        return true;
      } catch {
        return false;
      }
    }, "รูปแบบยอดเงินจริงไม่ถูกต้อง (ทศนิยมไม่เกิน 2 ตำแหน่ง)"),
  reconciliationNote: z
    .string()
    .trim()
    .max(1000, "หมายเหตุกระทบยอดต้องยาวไม่เกิน 1,000 ตัวอักษร")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  acknowledgeUnsettled: z.boolean().default(false),
});

export const auditLogQuerySchema = z.object({
  action: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  entityType: z
    .string()
    .trim()
    .max(64)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  from: optionalDateSchema,
  to: optionalDateSchema,
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export type ReportQueryInput = z.infer<typeof reportQuerySchema>;
export type ReportExportQueryInput = z.infer<typeof reportExportQuerySchema>;
export type CloseFundInput = z.infer<typeof closeFundSchema>;
export type AuditLogQueryInput = z.infer<typeof auditLogQuerySchema>;
