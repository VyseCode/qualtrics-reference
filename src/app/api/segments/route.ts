import { createSegment, listSegments, logAuditEvent } from "@/lib/data";
import { errorResponse } from "@/lib/http";
import { segmentCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  try {
    return Response.json({ segments: await listSegments() });
  } catch (error) {
    return errorResponse(error, "Unable to load audience segments.");
  }
}

export async function POST(request: Request) {
  try {
    const input = segmentCreateSchema.parse(await request.json());
    const segment = await createSegment(input);
    await logAuditEvent("Segment created", `${segment.name} audience was added.`);
    return Response.json({ segment }, { status: 201 });
  } catch (error) {
    return errorResponse(error, "Unable to create audience segment.");
  }
}
