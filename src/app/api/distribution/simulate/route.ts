import { getSurvey, listSegments } from "@/lib/data";
import { logAuditEvent, storeResponses } from "@/lib/data";
import { errorResponse } from "@/lib/http";
import { makeSimulatedResponses } from "@/lib/simulation";
import { simulationSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const input = simulationSchema.parse(await request.json());
    const survey = await getSurvey(input.surveyId);
    if (!survey) return Response.json({ error: "Survey not found." }, { status: 404 });
    if (survey.status !== "active") {
      return Response.json({ error: "Only active surveys can run a local simulation." }, { status: 409 });
    }

    const segments = await listSegments();
    const simulated = makeSimulatedResponses(survey, segments, input.count);
    await storeResponses(simulated);
    await logAuditEvent(
      "Simulation completed",
      `${simulated.length} fictional responses were added to ${survey.title}.`,
    );

    return Response.json({
      count: simulated.length,
      message: `${simulated.length} fictional responses added to this local workspace.`,
    }, { status: 201 });
  } catch (error) {
    return errorResponse(error, "Unable to run the local distribution simulation.");
  }
}
