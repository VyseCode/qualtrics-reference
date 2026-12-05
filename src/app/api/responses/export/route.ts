import { listResponses, listSegments, listSurveys } from "@/lib/data";
import { errorResponse } from "@/lib/http";
import { responseQuerySchema } from "@/lib/validation";

export const runtime = "nodejs";

const csvCell = (value: string | number) => {
  const raw = String(value);
  const safe = typeof value === "string" && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
};

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const filters = responseQuerySchema.parse(Object.fromEntries(url.searchParams));
    const [responses, surveys, segments] = await Promise.all([
      listResponses(filters),
      listSurveys(),
      listSegments(),
    ]);
    const surveyNames = new Map(surveys.map((survey) => [survey.id, survey.title]));
    const segmentNames = new Map(segments.map((segment) => [segment.id, segment.name]));
    const rows = [
      ["Synthetic respondent", "Survey", "Segment", "Channel", "Date", "NPS", "Satisfaction", "Sentiment", "Theme", "Feedback", "Source"],
      ...responses.map((response) => [
        response.respondentLabel,
        surveyNames.get(response.surveyId) ?? response.surveyId,
        segmentNames.get(response.segmentId) ?? response.segmentId,
        response.channel,
        response.createdAt,
        response.npsScore ?? "",
        response.satisfaction ?? "",
        response.sentiment,
        response.theme,
        response.feedback,
        response.source,
      ]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="qualtrics-reference-responses.csv"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return errorResponse(error, "Unable to export responses.");
  }
}
