import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createOrganizationsService } from "@/modules/organizations/organizations.service";
import { updateDepartmentSchema } from "@/modules/organizations/organizations.validation";

export async function PATCH(
  request: Request,
  context: {
    params: Promise<{ organizationId: string; departmentId: string }>;
  }
) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    const { organizationId, departmentId } = await context.params;
    const body: unknown = await request.json();
    const input = updateDepartmentSchema.parse(body);

    const service = createOrganizationsService();
    const department = await service.updateDepartment(
      user.id,
      organizationId,
      departmentId,
      input,
      {
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      }
    );
    return jsonOk({ department });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
