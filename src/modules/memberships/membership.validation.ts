import { z } from "zod";
import {
  ORG_ASSIGNABLE_ROLES,
  type RoleCode,
} from "@/modules/memberships/rbac.constants";

const orgRoleEnum = z.enum(
  ORG_ASSIGNABLE_ROLES as unknown as [RoleCode, ...RoleCode[]]
);

export const createInvitationSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("รูปแบบอีเมลไม่ถูกต้อง")
    .optional()
    .or(z.literal(""))
    .transform((v) => (v && v.length > 0 ? v : null)),
  roleCode: orgRoleEnum.default("MEMBER"),
  fundId: z.string().uuid("รหัสกองทุนไม่ถูกต้อง").optional().nullable(),
  expiresInDays: z.coerce.number().int().min(1).max(30).default(7),
});

export const updateOrgMemberSchema = z.object({
  roleCode: orgRoleEnum,
  departmentId: z.string().uuid("รหัสแผนกไม่ถูกต้อง").optional().nullable(),
});

export const acceptInviteCodeSchema = z.object({
  codeOrToken: z.string().trim().min(6, "รหัสเชิญไม่ถูกต้อง").max(128),
});

export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;
export type UpdateOrgMemberInput = z.infer<typeof updateOrgMemberSchema>;
