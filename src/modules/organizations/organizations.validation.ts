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
