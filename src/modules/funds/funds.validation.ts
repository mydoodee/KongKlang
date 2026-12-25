import { z } from "zod";
import {
  FUND_ASSIGNABLE_ROLES,
  type RoleCode,
} from "@/modules/memberships/rbac.constants";

const decimalAmountSchema = z
  .union([z.string(), z.number()])
  .transform((val) => String(val).trim())
  .refine(
    (val) => /^\d+(\.\d{1,2})?$/.test(val),
    "จำนวนเงินต้องเป็นตัวเลขที่ไม่ติดลบและทศนิยมไม่เกิน 2 ตำแหน่ง"
  )
  .transform((val) => {
    const [whole, frac = ""] = val.split(".");
    return `${whole}.${frac.padEnd(2, "0")}`;
  });

const optionalDecimalAmountSchema = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined) return null;
    const trimmed = String(val).trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  .refine(
    (val) => val === null || /^\d+(\.\d{1,2})?$/.test(val),
    "จำนวนเงินต้องเป็นตัวเลขที่ไม่ติดลบและทศนิยมไม่เกิน 2 ตำแหน่ง"
  )
  .transform((val) => {
    if (val === null) return null;
    const [whole, frac = ""] = val.split(".");
    return `${whole}.${frac.padEnd(2, "0")}`;
  });

const optionalDateSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine(
    (v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v),
    "รูปแบบวันที่ไม่ถูกต้อง (YYYY-MM-DD)"
  );

export const fundTypeSchema = z.enum([
  "TRIP",
  "FAMILY",
  "ACTIVITY",
  "DEPARTMENT",
  "PROJECT",
  "GENERAL",
]);

export const fundModeSchema = z.enum([
  "SHARED_FUND",
  "SHARED_EXPENSE",
  "HYBRID",
]);

export const fundStatusSchema = z.enum([
  "DRAFT",
  "ACTIVE",
  "FROZEN",
  "CLOSED",
  "ARCHIVED",
]);

export const approvalModeSchema = z.enum(["NONE", "THRESHOLD", "ALL"]);

export const fundPolicyInputSchema = z.object({
  approvalMode: approvalModeSchema.default("THRESHOLD"),
  requireSeparationOfDuties: z.boolean().default(true),
  managerApprovalLimit: decimalAmountSchema.default("1000.00"),
  singleApproverLimit: decimalAmountSchema.default("5000.00"),
  lowBalanceAlertAmount: optionalDecimalAmountSchema.optional(),
  requireReceiptOverAmount: optionalDecimalAmountSchema.optional(),
});

export const createFundSchema = z.object({
  organizationId: z.string().uuid("กรุณาเลือกกลุ่มหรือองค์กร"),
  departmentId: z
    .string()
    .uuid("รหัสแผนกไม่ถูกต้อง")
    .optional()
    .nullable()
    .or(z.literal(""))
    .transform((v) => (v && v.length > 0 ? v : null)),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "รหัสกองทุนต้องมีอย่างน้อย 2 ตัวอักษร")
    .max(40)
    .regex(/^[A-Z0-9_-]+$/, "รหัสกองทุนใช้ได้เฉพาะตัวอักษรอังกฤษ ตัวเลข - และ _"),
  name: z
    .string()
    .trim()
    .min(2, "ชื่อกองทุนต้องมีอย่างน้อย 2 ตัวอักษร")
    .max(160),
  description: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  type: fundTypeSchema.default("GENERAL"),
  mode: fundModeSchema.default("SHARED_FUND"),
  currency: z.enum(["THB"]).default("THB"),
  initialAmount: decimalAmountSchema.default("0.00"),
  targetAmount: optionalDecimalAmountSchema.optional(),
  startDate: optionalDateSchema,
  endDate: optionalDateSchema,
  receivingBankName: z
    .string()
    .trim()
    .max(100)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  receivingAccountNo: z
    .string()
    .trim()
    .max(64)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  receivingAccountName: z
    .string()
    .trim()
    .max(160)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  defaultContributionAmount: optionalDecimalAmountSchema.optional(),
  status: z.enum(["DRAFT", "ACTIVE"]).default("ACTIVE"),
  policy: fundPolicyInputSchema.optional(),
});

export const updateFundSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  description: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  departmentId: z
    .string()
    .uuid()
    .optional()
    .nullable()
    .or(z.literal(""))
    .transform((v) => (v && v.length > 0 ? v : null)),
  type: fundTypeSchema.optional(),
  mode: fundModeSchema.optional(),
  targetAmount: optionalDecimalAmountSchema.optional(),
  startDate: optionalDateSchema,
  endDate: optionalDateSchema,
  receivingBankName: z
    .string()
    .trim()
    .max(100)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  receivingAccountNo: z
    .string()
    .trim()
    .max(64)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  receivingAccountName: z
    .string()
    .trim()
    .max(160)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  defaultContributionAmount: optionalDecimalAmountSchema.optional(),
  status: fundStatusSchema.optional(),
  policy: fundPolicyInputSchema.optional(),
});

const fundRoleEnum = z.enum(
  FUND_ASSIGNABLE_ROLES as unknown as [RoleCode, ...RoleCode[]]
);

export const upsertFundMemberSchema = z.object({
  userId: z.string().uuid("รหัสผู้ใช้ไม่ถูกต้อง"),
  roleCode: fundRoleEnum,
});

export const updateFundMemberRoleSchema = z.object({
  roleCode: fundRoleEnum,
});

export type CreateFundInput = z.infer<typeof createFundSchema>;
export type UpdateFundInput = z.infer<typeof updateFundSchema>;
export type UpsertFundMemberInput = z.infer<typeof upsertFundMemberSchema>;
