import { z } from "zod";

export const organizationTypeSchema = z.enum([
  "PERSONAL_GROUP",
  "ACTIVITY_GROUP",
  "ORGANIZATION",
]);

export const organizationStatusSchema = z.enum(["ACTIVE", "ARCHIVED"]);

export const createOrganizationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "ชื่อกลุ่มหรือองค์กรต้องมีอย่างน้อย 2 ตัวอักษร")
    .max(160, "ชื่อกลุ่มหรือองค์กรต้องยาวไม่เกิน 160 ตัวอักษร"),
  type: organizationTypeSchema.default("PERSONAL_GROUP"),
  description: z
    .string()
    .trim()
    .max(1000, "รายละเอียดต้องยาวไม่เกิน 1,000 ตัวอักษร")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  imageUrl: z
    .string()
    .trim()
    .url("ลิงก์รูปภาพไม่ถูกต้อง")
    .max(500)
    .optional()
    .or(z.literal(""))
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const updateOrganizationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "ชื่อกลุ่มหรือองค์กรต้องมีอย่างน้อย 2 ตัวอักษร")
    .max(160)
    .optional(),
  type: organizationTypeSchema.optional(),
  description: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  imageUrl: z
    .string()
    .trim()
    .url("ลิงก์รูปภาพไม่ถูกต้อง")
    .max(500)
    .optional()
    .nullable()
    .or(z.literal(""))
    .transform((v) => (v && v.length > 0 ? v : null)),
  status: organizationStatusSchema.optional(),
});

export const createDepartmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "ชื่อแผนกต้องมีอย่างน้อย 2 ตัวอักษร")
    .max(140),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "รหัสแผนกต้องมีอย่างน้อย 2 ตัวอักษร")
    .max(40)
    .regex(/^[A-Z0-9_-]+$/, "รหัสแผนกใช้ได้เฉพาะตัวอักษรอังกฤษ ตัวเลข - และ _"),
  description: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const updateDepartmentSchema = z.object({
  name: z.string().trim().min(2).max(140).optional(),
  description: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
});

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;
export type UpdateDepartmentInput = z.infer<typeof updateDepartmentSchema>;

const optionalMoneySchema = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined) return null;
    const trimmed = String(val).trim();
    return trimmed.length > 0 ? trimmed : null;
  })
  .refine(
    (val) => val === null || /^\d+(?:\.\d{1,2})?$/.test(val),
    "จำนวนเงินต้องเป็นตัวเลขไม่ติดลบ ทศนิยมไม่เกิน 2 ตำแหน่ง"
  )
  .transform((val) => {
    if (val === null) return null;
    const [whole, frac = ""] = val.split(".");
    return `${whole}.${frac.padEnd(2, "0")}`;
  });

const optionalDateOnlySchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined) return null;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
  })
  .refine(
    (val) => val === null || /^\d{4}-\d{2}-\d{2}$/.test(val),
    "รูปแบบวันที่ไม่ถูกต้อง (YYYY-MM-DD)"
  );

export const createGroupWithFundSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "ชื่อกลุ่มต้องมีอย่างน้อย 2 ตัวอักษร")
      .max(160, "ชื่อกลุ่มต้องยาวไม่เกิน 160 ตัวอักษร"),
    description: z
      .string()
      .trim()
      .max(1000, "รายละเอียดต้องยาวไม่เกิน 1,000 ตัวอักษร")
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    initialAmount: optionalMoneySchema.transform((v) => v ?? "0.00"),
    targetAmount: optionalMoneySchema,
    startDate: optionalDateOnlySchema,
    endDate: optionalDateOnlySchema,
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
    defaultContributionAmount: optionalMoneySchema,
  })
  .refine(
    (data) => !data.startDate || !data.endDate || data.startDate <= data.endDate,
    {
      message: "วันที่เริ่มต้นต้องไม่มากกว่าวันที่สิ้นสุด",
      path: ["endDate"],
    }
  );

export type CreateGroupWithFundInput = z.infer<
  typeof createGroupWithFundSchema
>;
