import { listAuditEvents } from "@/lib/data";
import { errorResponse } from "@/lib/http";

export const runtime = "nodejs";

export async function GET() {
  try {
    return Response.json({ activity: await listAuditEvents() });
  } catch (error) {
    return errorResponse(error, "Unable to load workspace activity.");
  }
}
