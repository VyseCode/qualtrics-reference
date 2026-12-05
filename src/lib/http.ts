import { ZodError } from "zod";

export function errorResponse(error: unknown, fallback: string) {
  if (error instanceof ZodError) {
    return Response.json(
      { error: "Please check the submitted details.", details: error.issues },
      { status: 400 },
    );
  }
  if (error instanceof SyntaxError) {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "ValidationError"
  ) {
    return Response.json({ error: "Submitted values are not valid." }, { status: 400 });
  }

  console.error(fallback, error);
  return Response.json({ error: fallback }, { status: 500 });
}
