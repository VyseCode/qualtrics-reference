import { z } from "zod";

export const surveyQuestionSchema = z.object({
  id: z.string().min(1).max(80),
  kind: z.enum(["choice", "rating", "text", "nps"]),
  prompt: z.string().trim().min(4).max(240),
  required: z.boolean().default(true),
  choices: z.array(z.string().trim().min(1).max(80)).max(12).default([]),
  scale: z.number().int().min(3).max(10).default(5),
}).superRefine((question, context) => {
  if (question.kind === "choice" && question.choices.length < 2) {
    context.addIssue({
      code: "custom",
      path: ["choices"],
      message: "Choice questions need at least two answer options.",
    });
  }
  if (question.kind === "rating" && question.scale > 5) {
    context.addIssue({
      code: "custom",
      path: ["scale"],
      message: "Rating questions can use a scale of up to five stars.",
    });
  }
  if (question.kind === "nps" && question.scale !== 10) {
    context.addIssue({
      code: "custom",
      path: ["scale"],
      message: "NPS questions use the standard 0–10 scale.",
    });
  }
});

export const surveyCreateSchema = z.object({
  title: z.string().trim().min(3).max(90),
  description: z.string().trim().max(240).default(""),
  status: z.enum(["active", "draft", "closed"]).default("draft"),
  folder: z.string().trim().min(1).max(60).default("Uncategorized"),
  questions: z.array(surveyQuestionSchema).max(30).default([]),
});

export const surveyUpdateSchema = surveyCreateSchema.partial();

export const simulationSchema = z.object({
  surveyId: z.string().min(1).max(80),
  count: z.number().int().min(1).max(100),
});

const dateFilter = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(value);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Use a real calendar date.")
  .optional();

export const responseQuerySchema = z.object({
  surveyId: z.string().optional().default("all"),
  segmentId: z.string().optional().default("all"),
  sentiment: z.enum(["all", "positive", "neutral", "negative"]).optional().default("all"),
  channel: z.enum(["all", "In-product", "Email", "Web"]).optional().default("all"),
  fromDate: dateFilter,
  toDate: dateFilter,
  minScore: z.coerce.number().min(0).max(10).optional(),
  maxScore: z.coerce.number().min(0).max(10).optional(),
  query: z.string().trim().max(120).optional().default(""),
}).superRefine((filters, context) => {
  if (filters.fromDate && filters.toDate && filters.fromDate > filters.toDate) {
    context.addIssue({ code: "custom", path: ["fromDate"], message: "Start date must be before end date." });
  }
  if (filters.minScore !== undefined && filters.maxScore !== undefined && filters.minScore > filters.maxScore) {
    context.addIssue({ code: "custom", path: ["minScore"], message: "Minimum score must not exceed maximum score." });
  }
});

export const settingsUpdateSchema = z.object({
  workspaceName: z.string().trim().min(2).max(80),
  organization: z.string().trim().min(2).max(80),
  defaultLanguage: z.string().trim().min(2).max(32),
  retentionDays: z.number().int().min(30).max(730),
  anonymizedResponses: z.literal(true),
  distributionMode: z.literal("local-simulation"),
});

export const segmentCreateSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(180).default(""),
  color: z.string().regex(/^#[0-9a-f]{6}$/i).default("#5b67e8"),
});
