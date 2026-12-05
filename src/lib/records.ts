import type {
  AuditRecord,
  ResponseRecord,
  SegmentRecord,
  SurveyRecord,
} from "@/lib/types";

type MongoDate = Date | string | undefined;

const asDate = (value: MongoDate, fallback = "2026-12-01T00:00:00.000Z") => {
  const date = value ? new Date(value) : new Date(fallback);
  return Number.isNaN(date.getTime()) ? new Date(fallback).toISOString() : date.toISOString();
};

export function surveyRecord(value: {
  _id: string;
  title?: string;
  name?: string;
  description?: string;
  status?: string;
  folder?: string;
  type?: string;
  questions?: unknown;
  createdAt?: MongoDate;
  updatedAt?: MongoDate;
}): SurveyRecord {
  const questions = (Array.isArray(value.questions) ? value.questions : []).map((raw, index) => {
    const question = raw as {
      id?: unknown; kind?: unknown; type?: unknown; prompt?: unknown; required?: unknown;
      choices?: unknown; options?: unknown; scale?: unknown;
    };
    const candidateKind = String(question.kind ?? question.type ?? "text").toLowerCase();
    const kind = (["choice", "rating", "text", "nps"].includes(candidateKind)
      ? candidateKind
      : "text") as SurveyRecord["questions"][number]["kind"];
    const choices = Array.isArray(question.choices)
      ? question.choices
      : Array.isArray(question.options)
        ? question.options
        : [];
    return {
      id: typeof question.id === "string" ? question.id : `question-${index + 1}`,
      kind,
      prompt: typeof question.prompt === "string" ? question.prompt : "Share your feedback",
      required: typeof question.required === "boolean" ? question.required : true,
      choices: choices.filter((choice): choice is string => typeof choice === "string"),
      scale: kind === "nps"
        ? 10
        : kind === "rating"
          ? Math.min(5, typeof question.scale === "number" ? question.scale : 5)
          : 5,
    };
  });
  const statusValue = (value.status ?? "draft").toLowerCase();
  const status: SurveyRecord["status"] =
    statusValue === "active" ? "active" : statusValue === "closed" || statusValue === "paused" ? "closed" : "draft";
  const legacyFolders: Record<string, string> = {
    EX: "Customer experience",
    CSAT: "Customer experience",
    NPS: "Customer experience",
    Product: "Product research",
  };
  return {
    id: value._id,
    title: value.title ?? value.name ?? "Untitled survey",
    description: value.description ?? "",
    status,
    folder: value.folder ?? legacyFolders[value.type ?? ""] ?? value.type ?? "Uncategorized",
    questions,
    createdAt: asDate(value.createdAt ?? value.updatedAt),
    updatedAt: asDate(value.updatedAt ?? value.createdAt),
  };
}

export function responseRecord(value: Partial<Omit<ResponseRecord, "id" | "createdAt">> & {
  _id: string;
  createdAt?: MongoDate;
  completedAt?: MongoDate;
  score?: number;
  answers?: unknown;
}): ResponseRecord {
  const legacyAnswers = Array.isArray(value.answers) ? value.answers as {
    questionId?: unknown; answer?: unknown;
  }[] : [];
  const answers = value.answers && !Array.isArray(value.answers) && typeof value.answers === "object"
    ? value.answers as Record<string, string | number>
    : Object.fromEntries(legacyAnswers.flatMap((answer) =>
        typeof answer.questionId === "string" &&
        (typeof answer.answer === "string" || typeof answer.answer === "number")
          ? [[answer.questionId, answer.answer]]
          : [],
      ));
  const textAnswer = legacyAnswers.find((answer) => typeof answer.answer === "string")?.answer;
  const feedback = value.feedback ?? (typeof textAnswer === "string" ? textAnswer : "");
  const npsScore = value.npsScore ?? value.score ?? null;
  const satisfaction = value.satisfaction ?? null;
  const sentiment = value.sentiment ?? (
    (npsScore ?? (satisfaction ?? 3) * 2) >= 8
      ? "positive"
      : (npsScore ?? (satisfaction ?? 3) * 2) <= 4
        ? "negative"
        : "neutral"
  );
  return {
    id: value._id,
    surveyId: value.surveyId ?? "",
    respondentLabel: value.respondentLabel ?? `Synthetic respondent ${value._id.slice(-3)}`,
    segmentId: value.segmentId ?? "segment-new",
    answers,
    npsScore,
    satisfaction,
    sentiment,
    channel: value.channel ?? "Web",
    feedback,
    theme: value.theme ?? "Customer feedback",
    createdAt: asDate(value.createdAt ?? value.completedAt),
    source: value.source ?? "seed",
  };
}

export function segmentRecord(
  value: Omit<SegmentRecord, "id"> & { _id: string },
): SegmentRecord {
  const { _id, ...rest } = value;
  return { ...rest, id: _id };
}

export function auditRecord(value: Omit<AuditRecord, "id" | "createdAt"> & {
  _id: string;
  createdAt: MongoDate;
}): AuditRecord {
  const { _id, createdAt, ...rest } = value;
  return {
    ...rest,
    id: _id,
    createdAt: asDate(createdAt),
  };
}
