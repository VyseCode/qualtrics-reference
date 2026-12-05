import { connectToDatabase } from "@/lib/db";
import { ResponseModel, SurveyModel } from "@/lib/models";

export const runtime = "nodejs";

export async function GET() {
  try {
    await connectToDatabase();
    const [surveys, responses] = await Promise.all([
      SurveyModel.estimatedDocumentCount(),
      ResponseModel.estimatedDocumentCount(),
    ]);
    return Response.json({
      status: "ok",
      database: "connected",
      databaseName: "qualtrics_ref",
      counts: { surveys, responses },
    });
  } catch {
    return Response.json({ status: "unavailable", database: "disconnected" }, { status: 503 });
  }
}
