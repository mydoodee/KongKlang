import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createOrganizationsService } from "@/modules/organizations/organizations.service";
import { updateOrganizationSchema } from "@/modules/organizations/organizations.validation";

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
    const organization = await service.getOrganizationDetail(
      user.id,
      organizationId
    );
    return jsonOk({ organization });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ organizationId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    const { organizationId } = await context.params;
    const body: unknown = await request.json();
    const input = updateOrganizationSchema.parse(body);

    const service = createOrganizationsService();
    const organization = await service.updateOrganization(
      user.id,
      organizationId,
      input,
      {
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      }
    );
    return jsonOk({ organization });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ organizationId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    const { organizationId } = await context.params;

    const service = createOrganizationsService();
    const deleted = await service.deleteOrganization(user.id, organizationId, {
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return jsonOk(deleted);
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
