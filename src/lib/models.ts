import { model, models, Schema, type Model } from "mongoose";
import type {
  AuditRecord,
  ResponseRecord,
  SegmentRecord,
  SurveyRecord,
  WorkspaceSettings,
} from "@/lib/types";

type SurveyDocument = Omit<SurveyRecord, "id" | "createdAt" | "updatedAt"> & {
  _id: string;
  createdAt: Date;
  updatedAt: Date;
};
type ResponseDocument = Omit<ResponseRecord, "id" | "createdAt"> & {
  _id: string;
  createdAt: Date;
};
type SegmentDocument = Omit<SegmentRecord, "id"> & { _id: string };
type SettingsDocument = WorkspaceSettings & { _id: string };
type AuditDocument = Omit<AuditRecord, "id" | "createdAt"> & {
  _id: string;
  createdAt: Date;
};

const questionSchema = new Schema<SurveyRecord["questions"][number]>(
  {
    id: { type: String, required: true },
    kind: { type: String, enum: ["choice", "rating", "text", "nps"], required: true },
    prompt: { type: String, required: true },
    required: { type: Boolean, default: true },
    choices: { type: [String], default: [] },
    scale: { type: Number, default: 5 },
  },
  { _id: false },
);

const surveySchema = new Schema<SurveyDocument>(
  {
    _id: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    status: { type: String, enum: ["active", "draft", "closed"], default: "draft" },
    folder: { type: String, default: "Uncategorized" },
    questions: { type: [questionSchema], default: [] },
  },
  { timestamps: true, versionKey: false },
);

const responseSchema = new Schema<ResponseDocument>(
  {
    _id: { type: String, required: true },
    surveyId: { type: String, required: true, index: true },
    respondentLabel: { type: String, required: true },
    segmentId: { type: String, required: true, index: true },
    answers: { type: Schema.Types.Mixed, required: true },
    npsScore: { type: Number, min: 0, max: 10, default: null },
    satisfaction: { type: Number, min: 1, max: 5, default: null },
    sentiment: { type: String, enum: ["positive", "neutral", "negative"], required: true },
    channel: { type: String, enum: ["In-product", "Email", "Web"], required: true },
    feedback: { type: String, default: "" },
    theme: { type: String, default: "Other" },
    source: { type: String, enum: ["seed", "simulation"], default: "seed" },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

const segmentSchema = new Schema<SegmentDocument>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    color: { type: String, default: "#5b67e8" },
  },
  { versionKey: false },
);

const settingsSchema = new Schema<SettingsDocument>(
  {
    _id: { type: String, required: true },
    workspaceName: { type: String, required: true },
    organization: { type: String, required: true },
    defaultLanguage: { type: String, default: "English" },
    retentionDays: { type: Number, min: 30, max: 730, default: 180 },
    anonymizedResponses: { type: Boolean, default: true },
    distributionMode: { type: String, enum: ["local-simulation"], default: "local-simulation" },
  },
  { versionKey: false },
);

const auditSchema = new Schema<AuditDocument>(
  {
    _id: { type: String, required: true },
    action: { type: String, required: true },
    detail: { type: String, required: true },
    source: { type: String, enum: ["seed", "user"], default: "user" },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

export const SurveyModel =
  (models.Survey as Model<SurveyDocument> | undefined) ??
  model<SurveyDocument>("Survey", surveySchema);
export const ResponseModel =
  (models.Response as Model<ResponseDocument> | undefined) ??
  model<ResponseDocument>("Response", responseSchema);
export const SegmentModel =
  (models.Segment as Model<SegmentDocument> | undefined) ??
  model<SegmentDocument>("Segment", segmentSchema);
export const SettingsModel =
  (models.WorkspaceSettings as Model<SettingsDocument> | undefined) ??
  model<SettingsDocument>("WorkspaceSettings", settingsSchema);
export const AuditModel =
  (models.AuditEvent as Model<AuditDocument> | undefined) ??
  model<AuditDocument>("AuditEvent", auditSchema);
