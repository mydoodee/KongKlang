import { toErrorResponse } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createOrganizationsService } from "@/modules/organizations/organizations.service";
import { createOrganizationSchema } from "@/modules/organizations/organizations.validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const meta = getRequestMeta(request);
  try {
    const user = await requireApiUser(request);
    const service = createOrganizationsService();
    const items = await service.listUserOrganizations(user.id);
    return jsonOk({ organizations: items });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}

export async function POST(request: Request) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    const body: unknown = await request.json();
    const input = createOrganizationSchema.parse(body);

    const service = createOrganizationsService();
    const organization = await service.createOrganization(user.id, input, {
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return jsonOk({ organization }, 201);
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}
