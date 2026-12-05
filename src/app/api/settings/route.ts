import { getSettings, logAuditEvent, saveSettings } from "@/lib/data";
import { errorResponse } from "@/lib/http";
import { settingsUpdateSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  try {
    return Response.json({ settings: await getSettings() });
  } catch (error) {
    return errorResponse(error, "Unable to load workspace settings.");
  }
}

export async function PATCH(request: Request) {
  try {
    const input = settingsUpdateSchema.parse(await request.json());
    await saveSettings(input);
    await logAuditEvent("Workspace settings updated", `${input.workspaceName} settings were saved.`);
    return Response.json({ settings: input });
  } catch (error) {
    return errorResponse(error, "Unable to save workspace settings.");
  }
}
