import { createSurvey, listSurveys, logAuditEvent } from "@/lib/data";
import { errorResponse } from "@/lib/http";
import { surveyCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  try {
    return Response.json({ surveys: await listSurveys() });
  } catch (error) {
    return errorResponse(error, "Unable to load surveys.");
  }
}

export async function POST(request: Request) {
  try {
    const input = surveyCreateSchema.parse(await request.json());
    const survey = await createSurvey(input);
    await logAuditEvent("Survey created", `${survey.title} was added to the library.`);
    return Response.json({ survey }, { status: 201 });
  } catch (error) {
    return errorResponse(error, "Unable to create survey.");
  }
}
