import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createOrganizationsService } from "@/modules/organizations/organizations.service";
import { createDepartmentSchema } from "@/modules/organizations/organizations.validation";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ organizationId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    const user = await requireApiUser(request);
    const { organizationId } = await context.params;
    const service = createOrganizationsService();
    const departments = await service.listDepartments(user.id, organizationId);
    return jsonOk({ departments });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ organizationId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    const { organizationId } = await context.params;
    const body: unknown = await request.json();
    const input = createDepartmentSchema.parse(body);

    const service = createOrganizationsService();
    const department = await service.createDepartment(
      user.id,
      organizationId,
      input,
      {
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      }
    );
    return jsonOk({ department }, 201);
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
