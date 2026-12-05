export type SurveyStatus = "active" | "draft" | "closed";
export type QuestionKind = "choice" | "rating" | "text" | "nps";
export type Sentiment = "positive" | "neutral" | "negative";
export type ResponseChannel = "In-product" | "Email" | "Web";

export interface SurveyQuestion {
  id: string;
  kind: QuestionKind;
  prompt: string;
  required: boolean;
  choices: string[];
  scale: number;
}

export interface SurveyRecord {
  id: string;
  title: string;
  description: string;
  status: SurveyStatus;
  folder: string;
  questions: SurveyQuestion[];
  createdAt: string;
  updatedAt: string;
}

export interface SegmentRecord {
  id: string;
  name: string;
  description: string;
  color: string;
}

export interface ResponseRecord {
  id: string;
  surveyId: string;
  respondentLabel: string;
  segmentId: string;
  answers: Record<string, string | number>;
  npsScore: number | null;
  satisfaction: number | null;
  sentiment: Sentiment;
  channel: ResponseChannel;
  feedback: string;
  theme: string;
  createdAt: string;
  source: "seed" | "simulation";
}

export interface WorkspaceSettings {
  workspaceName: string;
  organization: string;
  defaultLanguage: string;
  retentionDays: number;
  anonymizedResponses: true;
  distributionMode: "local-simulation";
}

export interface DashboardData {
  totalResponses: number;
  activeSurveys: number;
  averageSatisfaction: number;
  nps: number;
  responseChange: number;
  trend: { label: string; responses: number; score: number }[];
  surveyBreakdown: { surveyId: string; title: string; responses: number; rate: number }[];
  recentResponses: ResponseRecord[];
  themes: { name: string; count: number; sentiment: Sentiment }[];
  sentiment: { positive: number; neutral: number; negative: number };
}

export interface AuditRecord {
  id: string;
  action: string;
  detail: string;
  createdAt: string;
  source: "seed" | "user";
}
