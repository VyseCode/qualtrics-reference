import { getSurvey, logAuditEvent, updateSurvey } from "@/lib/data";
import { errorResponse } from "@/lib/http";
import { surveyUpdateSchema } from "@/lib/validation";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const survey = await getSurvey(id);
    if (!survey) return Response.json({ error: "Survey not found." }, { status: 404 });
    return Response.json({ survey });
  } catch (error) {
    return errorResponse(error, "Unable to load this survey.");
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const input = surveyUpdateSchema.parse(await request.json());
    const survey = await updateSurvey(id, input);
    if (!survey) return Response.json({ error: "Survey not found." }, { status: 404 });
    await logAuditEvent("Survey updated", `${survey.title} was updated.`);
    return Response.json({ survey });
  } catch (error) {
    return errorResponse(error, "Unable to save this survey.");
  }
}
