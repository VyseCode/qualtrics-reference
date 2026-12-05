import { randomUUID } from "node:crypto";
import { connectToDatabase } from "@/lib/db";
import { auditFixtures, settingsFixture } from "@/lib/fixtures";
import { AuditModel, ResponseModel, SegmentModel, SettingsModel, SurveyModel } from "@/lib/models";
import { auditRecord, responseRecord, segmentRecord, surveyRecord } from "@/lib/records";
import type { AuditRecord, DashboardData, ResponseRecord, SegmentRecord, SurveyRecord, WorkspaceSettings } from "@/lib/types";

type MongoSurvey = Parameters<typeof surveyRecord>[0];
type MongoResponse = Parameters<typeof responseRecord>[0];
type ResponseFilters = {
  surveyId?: string; segmentId?: string; sentiment?: string; channel?: string;
  fromDate?: string; toDate?: string; minScore?: number; maxScore?: number; query?: string;
};

export async function listSurveys(): Promise<SurveyRecord[]> {
  await connectToDatabase();
  const documents = await SurveyModel.find().sort({ updatedAt: -1 }).exec();
  return documents.map((document) => surveyRecord(document.toObject() as MongoSurvey));
}

export async function getSurvey(id: string): Promise<SurveyRecord | null> {
  await connectToDatabase();
  const document = await SurveyModel.findById(id).exec();
  return document ? surveyRecord(document.toObject() as MongoSurvey) : null;
}

export async function createSurvey(
  input: Omit<SurveyRecord, "id" | "createdAt" | "updatedAt">,
): Promise<SurveyRecord> {
  await connectToDatabase();
  const document = await SurveyModel.create({ _id: "survey-" + randomUUID(), ...input });
  return surveyRecord(document.toObject() as MongoSurvey);
}

export async function updateSurvey(
  id: string,
  input: Partial<Omit<SurveyRecord, "id" | "createdAt" | "updatedAt">>,
): Promise<SurveyRecord | null> {
  await connectToDatabase();
  const document = await SurveyModel.findByIdAndUpdate(
    id,
    { $set: input },
    { returnDocument: "after", runValidators: true },
  ).exec();
  return document ? surveyRecord(document.toObject() as MongoSurvey) : null;
}

export async function listSegments(): Promise<(SegmentRecord & { responseCount: number })[]> {
  await connectToDatabase();
  const [segments, counts] = await Promise.all([
    SegmentModel.find().sort({ name: 1 }).exec(),
    ResponseModel.aggregate<{ _id: string; count: number }>([{ $group: { _id: "$segmentId", count: { $sum: 1 } } }]).exec(),
  ]);
  const countById = new Map(counts.map((entry) => [entry._id, entry.count]));
  return segments.map((segment) => ({ ...segmentRecord(segment.toObject()), responseCount: countById.get(segment.id) ?? 0 }));
}

export async function createSegment(
  input: Omit<SegmentRecord, "id">,
): Promise<SegmentRecord> {
  await connectToDatabase();
  const document = await SegmentModel.create({ _id: "segment-" + randomUUID(), ...input });
  return segmentRecord(document.toObject());
}

export async function storeResponses(responses: ResponseRecord[]): Promise<void> {
  if (responses.length === 0) return;
  await connectToDatabase();
  await ResponseModel.insertMany(responses.map(({ id, createdAt, ...response }) => ({
    _id: id,
    ...response,
    createdAt: new Date(createdAt),
  })));
}

export async function listResponses(filters: ResponseFilters = {}): Promise<ResponseRecord[]> {
  await connectToDatabase();
  const mongoFilter: Record<string, unknown> = {};
  if (filters.surveyId && filters.surveyId !== "all") mongoFilter.surveyId = filters.surveyId;
  if (filters.segmentId && filters.segmentId !== "all") mongoFilter.segmentId = filters.segmentId;
  if (filters.sentiment && filters.sentiment !== "all") mongoFilter.sentiment = filters.sentiment;
  if (filters.channel && filters.channel !== "all") mongoFilter.channel = filters.channel;
  if (filters.fromDate || filters.toDate) {
    const createdAt: { $gte?: Date; $lt?: Date } = {};
    if (filters.fromDate) createdAt.$gte = new Date(filters.fromDate + "T00:00:00.000Z");
    if (filters.toDate) {
      const end = new Date(filters.toDate + "T00:00:00.000Z");
      end.setUTCDate(end.getUTCDate() + 1);
      createdAt.$lt = end;
    }
    mongoFilter.createdAt = createdAt;
  }
  if (filters.minScore !== undefined || filters.maxScore !== undefined) {
    const normalizedScore = { $ifNull: ["$npsScore", { $multiply: ["$satisfaction", 2] }] };
    const bounds: unknown[] = [];
    if (filters.minScore !== undefined) bounds.push({ $gte: [normalizedScore, filters.minScore] });
    if (filters.maxScore !== undefined) bounds.push({ $lte: [normalizedScore, filters.maxScore] });
    mongoFilter.$expr = { $and: bounds };
  }
  if (filters.query) {
    const escaped = filters.query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = new RegExp(escaped, "i");
    mongoFilter.$or = [{ feedback: match }, { theme: match }, { respondentLabel: match }];
  }
  const documents = await ResponseModel.find(mongoFilter).sort({ createdAt: -1 }).limit(500).exec();
  return documents.map((document) => responseRecord(document.toObject() as MongoResponse));
}

export async function getSettings(): Promise<WorkspaceSettings> {
  await connectToDatabase();
  const document = await SettingsModel.findById("workspace-default").exec();
  if (!document) return settingsFixture;
  const settings = document.toObject();
  return {
    workspaceName: settings.workspaceName,
    organization: settings.organization,
    defaultLanguage: settings.defaultLanguage,
    retentionDays: settings.retentionDays,
    anonymizedResponses: true,
    distributionMode: "local-simulation",
  };
}

export async function saveSettings(settings: WorkspaceSettings): Promise<void> {
  await connectToDatabase();
  await SettingsModel.findByIdAndUpdate(
    "workspace-default",
    { $set: settings, $setOnInsert: { _id: "workspace-default" } },
    { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
  ).exec();
}

export async function listAuditEvents(): Promise<AuditRecord[]> {
  await connectToDatabase();
  const documents = await AuditModel.find().sort({ createdAt: -1 }).limit(50).exec();
  if (documents.length === 0) return auditFixtures;
  return documents.map((document) => auditRecord(document.toObject()));
}

export async function logAuditEvent(action: string, detail: string): Promise<void> {
  await connectToDatabase();
  await AuditModel.create({ _id: "audit-" + randomUUID(), action, detail, source: "user" });
}

export async function getDashboardData(): Promise<DashboardData> {
  const [surveys, responses] = await Promise.all([listSurveys(), listResponses()]);
  const rated = responses.filter((response) => response.satisfaction !== null);
  const npsResponses = responses.filter((response) => response.npsScore !== null);
  const promoters = npsResponses.filter((response) => (response.npsScore ?? 0) >= 9).length;
  const detractors = npsResponses.filter((response) => (response.npsScore ?? 0) <= 6).length;
  const nps = npsResponses.length ? Math.round(((promoters - detractors) / npsResponses.length) * 100) : 0;
  const sentiment = {
    positive: responses.filter((response) => response.sentiment === "positive").length,
    neutral: responses.filter((response) => response.sentiment === "neutral").length,
    negative: responses.filter((response) => response.sentiment === "negative").length,
  };
  const themes = new Map<string, { count: number; positive: number; negative: number }>();
  for (const response of responses) {
    const theme = themes.get(response.theme) ?? { count: 0, positive: 0, negative: 0 };
    theme.count += 1;
    if (response.sentiment === "positive") theme.positive += 1;
    if (response.sentiment === "negative") theme.negative += 1;
    themes.set(response.theme, theme);
  }

  const weekStart = new Date();
  weekStart.setUTCHours(0, 0, 0, 0);
  weekStart.setUTCDate(weekStart.getUTCDate() - ((weekStart.getUTCDay() + 6) % 7));
  const weeks = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(weekStart);
    date.setUTCDate(date.getUTCDate() - (5 - index) * 7);
    return date;
  });
  const trend = weeks.map((start) => {
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 7);
    const weekResponses = responses.filter((response) => {
      const date = new Date(response.createdAt);
      return date >= start && date < end;
    });
    const scores = weekResponses.flatMap((response) => response.satisfaction === null ? [] : [response.satisfaction]);
    return {
      label: start.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
      responses: weekResponses.length,
      score: scores.length ? Number((scores.reduce((sum, score) => sum + score, 0) / scores.length).toFixed(1)) : 0,
    };
  });
  const now = Date.now();
  const currentPeriod = responses.filter((response) => now - new Date(response.createdAt).getTime() <= 14 * 86400000).length;
  const previousPeriod = responses.filter((response) => {
    const age = now - new Date(response.createdAt).getTime();
    return age > 14 * 86400000 && age <= 28 * 86400000;
  }).length;
  const responseChange = previousPeriod ? Math.round(((currentPeriod - previousPeriod) / previousPeriod) * 100) : 0;

  return {
    totalResponses: responses.length,
    activeSurveys: surveys.filter((survey) => survey.status === "active").length,
    averageSatisfaction: rated.length ? Number((rated.reduce((sum, response) => sum + (response.satisfaction ?? 0), 0) / rated.length).toFixed(1)) : 0,
    nps,
    responseChange,
    trend,
    surveyBreakdown: surveys.map((survey) => {
      const count = responses.filter((response) => response.surveyId === survey.id).length;
      return { surveyId: survey.id, title: survey.title, responses: count, rate: count ? Math.min(96, 54 + count * 2) : 0 };
    }),
    recentResponses: responses.slice(0, 6),
    themes: [...themes.entries()]
      .map(([name, value]) => ({ name, count: value.count, sentiment: value.negative > value.positive ? "negative" as const : value.positive > value.negative ? "positive" as const : "neutral" as const }))
      .sort((left, right) => right.count - left.count)
      .slice(0, 5),
    sentiment,
  };
}
