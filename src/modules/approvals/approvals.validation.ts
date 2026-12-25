import { z } from "zod";

export const decideApprovalSchema = z
  .object({
    decision: z.enum(["APPROVED", "REJECTED"]),
    comment: z
      .string()
      .trim()
      .max(500)
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
  })
  .refine(
    (val) =>
      val.decision === "APPROVED" ||
      (val.comment !== null && val.comment.length >= 3),
    {
      message: "กรุณาระบุเหตุผลการปฏิเสธอย่างน้อย 3 ตัวอักษร",
      path: ["comment"],
    }
  );

export type DecideApprovalInput = z.infer<typeof decideApprovalSchema>;
