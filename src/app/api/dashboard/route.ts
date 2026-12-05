import { getDashboardData } from "@/lib/data";
import { errorResponse } from "@/lib/http";

export const runtime = "nodejs";

export async function GET() {
  try {
    return Response.json({ dashboard: await getDashboardData() });
  } catch (error) {
    return errorResponse(error, "Unable to load experience analytics.");
  }
}
