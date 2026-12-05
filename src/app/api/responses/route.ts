import { listResponses } from "@/lib/data";
import { errorResponse } from "@/lib/http";
import { responseQuerySchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const filters = responseQuerySchema.parse(Object.fromEntries(url.searchParams));
    const responses = await listResponses(filters);
    return Response.json({ responses });
  } catch (error) {
    return errorResponse(error, "Unable to load responses.");
  }
}
