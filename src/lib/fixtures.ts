import type { AuditRecord, ResponseRecord, SegmentRecord, SurveyRecord, WorkspaceSettings } from "@/lib/types";

const question = (
  id: string,
  kind: SurveyRecord["questions"][number]["kind"],
  prompt: string,
  options: Partial<SurveyRecord["questions"][number]> = {},
): SurveyRecord["questions"][number] => ({
  id, kind, prompt, required: true, choices: [], scale: kind === "nps" ? 10 : 5, ...options,
});

export const surveyFixtures: SurveyRecord[] = [
  {
    id: "survey-customer-pulse", title: "Quarterly customer pulse",
    description: "A quick check-in on the moments that shape the customer experience.",
    status: "active", folder: "Customer experience", createdAt: "2026-09-10T09:00:00.000Z", updatedAt: "2026-11-24T11:30:00.000Z",
    questions: [
      question("pulse-satisfaction", "rating", "How satisfied are you with your overall experience?"),
      question("pulse-effort", "choice", "How easy was it to get what you needed?", { choices: ["Very easy", "Somewhat easy", "Neither", "Somewhat difficult", "Very difficult"] }),
      question("pulse-feature", "choice", "Which part of the experience matters most to you?", { choices: ["Product quality", "Helpful support", "Getting started", "Clear communication"] }),
      question("pulse-feedback", "text", "What is one thing we could make better?", { required: false }),
      question("pulse-nps", "nps", "How likely are you to recommend us to a colleague?"),
    ],
  },
  {
    id: "survey-onboarding", title: "Getting started check-in",
    description: "Understand how new customers move from first login to first value.",
    status: "active", folder: "Customer experience", createdAt: "2026-10-02T08:15:00.000Z", updatedAt: "2026-11-20T14:10:00.000Z",
    questions: [
      question("onboarding-confidence", "rating", "How confident did you feel getting started?"),
      question("onboarding-resource", "choice", "What helped you get started?", { choices: ["Product tour", "Help center", "A teammate", "I figured it out"] }),
      question("onboarding-feedback", "text", "What would have made your first week easier?", { required: false }),
      question("onboarding-nps", "nps", "How likely are you to recommend the onboarding experience?"),
    ],
  },
  {
    id: "survey-support", title: "Support conversation follow-up",
    description: "A lightweight follow-up after a resolved support conversation.",
    status: "active", folder: "Support", createdAt: "2026-08-28T15:00:00.000Z", updatedAt: "2026-11-18T16:20:00.000Z",
    questions: [
      question("support-satisfaction", "rating", "How satisfied are you with the help you received?"),
      question("support-resolution", "choice", "Was your question resolved?", { choices: ["Yes, completely", "Partly", "Not yet"] }),
      question("support-feedback", "text", "What stood out about this conversation?", { required: false }),
      question("support-nps", "nps", "How likely are you to recommend our support team?"),
    ],
  },
  {
    id: "survey-checkout", title: "Checkout experience",
    description: "A short pulse about the steps between choosing and completing an order.",
    status: "active", folder: "Customer experience", createdAt: "2026-09-22T10:00:00.000Z", updatedAt: "2026-11-16T12:15:00.000Z",
    questions: [
      question("checkout-satisfaction", "rating", "How satisfied are you with checkout today?"),
      question("checkout-clear", "choice", "Was anything confusing?", { choices: ["No, it was clear", "Payment options", "Delivery details"] }),
      question("checkout-feedback", "text", "What would make checkout feel easier?", { required: false }),
    ],
  },
  {
    id: "survey-delivery", title: "Delivery follow-up",
    description: "Measure the experience after an order arrives.",
    status: "active", folder: "Customer experience", createdAt: "2026-10-12T09:30:00.000Z", updatedAt: "2026-11-12T08:45:00.000Z",
    questions: [
      question("delivery-nps", "nps", "How likely are you to recommend our delivery experience?"),
      question("delivery-arrival", "choice", "How did your delivery arrive?", { choices: ["Right on time", "A little late", "Earlier than expected"] }),
      question("delivery-feedback", "text", "What stood out about your delivery?", { required: false }),
    ],
  },
  {
    id: "survey-concept", title: "Workspace concept test",
    description: "Explore early reactions to a clearer, more focused workspace.",
    status: "draft", folder: "Product research", createdAt: "2026-11-03T10:00:00.000Z", updatedAt: "2026-11-26T13:45:00.000Z",
    questions: [
      question("concept-fit", "choice", "How well does this concept fit the way you work?", { choices: ["A great fit", "Somewhat", "Not sure yet", "Not a fit"] }),
      question("concept-feedback", "text", "What would you change about this concept?", { required: false }),
      question("concept-nps", "nps", "How likely are you to explore this concept further?"),
    ],
  },
  {
    id: "survey-summit", title: "Customer summit feedback",
    description: "Capture event feedback while the experience is fresh.",
    status: "closed", folder: "Events", createdAt: "2026-07-14T10:00:00.000Z", updatedAt: "2026-10-30T16:00:00.000Z",
    questions: [
      question("summit-overall", "rating", "How would you rate the event overall?"),
      question("summit-session", "choice", "Which session was most useful?", { choices: ["Customer stories", "Product roadmap", "Workshops"] }),
      question("summit-next", "text", "What should we include next time?", { required: false }),
    ],
  },
];

export const segmentFixtures: SegmentRecord[] = [
  { id: "segment-enterprise", name: "Enterprise teams", description: "Larger teams with shared workflows.", color: "#5b67e8" },
  { id: "segment-growing", name: "Growing teams", description: "Teams building new processes as they scale.", color: "#20a881" },
  { id: "segment-new", name: "New customers", description: "Recently started exploring the workspace.", color: "#e5a13c" },
  { id: "segment-admins", name: "Workspace admins", description: "People who configure the experience for others.", color: "#df6f76" },
];

const feedbackSnippets = [
  "The support team made a complicated setup feel straightforward.",
  "A clearer next step would make this feel even smoother.",
  "The experience felt thoughtful from start to finish.",
  "A guided checklist would help our team get started confidently.",
  "Everything worked well, especially the helpful guidance.",
  "It took a little time to find the right information.",
  "The product feels reliable and easy to recommend to a teammate.",
  "More flexibility around reporting would be useful.",
  "The labels could be simpler for first-time users.",
];
const themes = ["Helpful support", "Clear communication", "Product quality", "Getting started", "Product quality", "Getting started", "Product quality", "Reporting", "Clear communication"];
const channels = ["In-product", "Email", "Web"] as const;

function answerFor(question: SurveyRecord["questions"][number], index: number, feedback: string): string | number {
  if (question.kind === "choice") return question.choices[index % question.choices.length] ?? "Not sure";
  if (question.kind === "rating") return (index % question.scale) + 1;
  if (question.kind === "nps") return (index * 7 + 4) % 11;
  return feedback;
}

export const responseFixtures: ResponseRecord[] = Array.from({ length: 84 }, (_, index) => {
  const survey = surveyFixtures[index % surveyFixtures.length];
  const feedback = feedbackSnippets[index % feedbackSnippets.length];
  const answers: Record<string, string | number> = {};
  for (const item of survey.questions) answers[item.id] = answerFor(item, index, feedback);
  const npsQuestion = survey.questions.find((item) => item.kind === "nps");
  const ratingQuestion = survey.questions.find((item) => item.kind === "rating");
  const npsScore = npsQuestion ? Number(answers[npsQuestion.id]) : null;
  const satisfaction = ratingQuestion ? Number(answers[ratingQuestion.id]) : null;
  const score = npsScore ?? (satisfaction ?? 3) * 2;
  const day = (index * 11) % 30;
  return {
    id: "seed-response-" + String(index + 1).padStart(3, "0"),
    surveyId: survey.id,
    respondentLabel: "Synthetic respondent " + String(index + 1).padStart(3, "0"),
    segmentId: segmentFixtures[index % segmentFixtures.length].id,
    answers,
    npsScore,
    satisfaction,
    sentiment: score >= 8 ? "positive" : score <= 4 ? "negative" : "neutral",
    channel: channels[index % channels.length],
    feedback,
    theme: themes[index % themes.length],
    createdAt: new Date(Date.UTC(2026, 10, 5 + day, 8 + (index % 10), (index * 13) % 60)).toISOString(),
    source: "seed",
  };
});

export const settingsFixture: WorkspaceSettings = {
  workspaceName: "Experience workspace",
  organization: "Northstar Labs (demo)",
  defaultLanguage: "English",
  retentionDays: 180,
  anonymizedResponses: true,
  distributionMode: "local-simulation",
};

export const auditFixtures: AuditRecord[] = [
  { id: "seed-audit-survey", action: "Survey created", detail: "Quarterly customer pulse was added to the library.", createdAt: "2026-12-05T10:15:00.000Z", source: "seed" },
  { id: "seed-audit-simulation", action: "Simulation completed", detail: "12 fictional responses were added to Getting started check-in.", createdAt: "2026-12-04T15:40:00.000Z", source: "seed" },
  { id: "seed-audit-segment", action: "Segment created", detail: "New customers audience is ready to explore.", createdAt: "2026-12-03T11:25:00.000Z", source: "seed" },
  { id: "seed-audit-settings", action: "Workspace settings updated", detail: "Anonymized local demo settings are enabled.", createdAt: "2026-12-02T09:00:00.000Z", source: "seed" },
];
