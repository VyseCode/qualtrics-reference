import { randomUUID } from "node:crypto";
import type { ResponseRecord, SegmentRecord, SurveyRecord } from "@/lib/types";

const syntheticComments = [
  "A clearer next step would make this feel even easier.",
  "The experience is thoughtful and the small details add up.",
  "A few more examples would help our team get started confidently.",
  "The support follow-up was kind, clear, and genuinely useful.",
  "I appreciate how quickly the new workflow fits into our routine.",
  "Some of the labels could be simpler for first-time users.",
  "The product feels reliable and easy to recommend to a teammate.",
  "A guided checklist would make the first session smoother.",
];

const themeFor = (text: string) => {
  const lower = text.toLowerCase();
  if (lower.includes("support") || lower.includes("follow-up")) return "Helpful support";
  if (lower.includes("start") || lower.includes("first") || lower.includes("checklist")) return "Getting started";
  if (lower.includes("clear") || lower.includes("label") || lower.includes("example")) return "Clear communication";
  return "Product quality";
};

const channels = ["In-product", "Email", "Web"] as const;

export function makeSimulatedResponses(
  survey: SurveyRecord,
  segments: SegmentRecord[],
  count: number,
): ResponseRecord[] {
  const safeSegments = segments.length ? segments : [{
    id: "segment-new",
    name: "New customers",
    description: "Synthetic preview segment.",
    color: "#e5a13c",
  }];

  return Array.from({ length: count }, (_, index) => {
    const answers: Record<string, string | number> = {};
    let npsScore: number | null = null;
    let satisfaction: number | null = null;
    let feedback = "";

    for (const question of survey.questions) {
      if (question.kind === "choice") {
        const options = question.choices.length ? question.choices : ["Very helpful", "Somewhat helpful"];
        answers[question.id] = options[(index + question.id.length) % options.length];
      } else if (question.kind === "rating") {
        const scale = Math.min(5, question.scale);
        const value = 1 + ((index + question.id.length) % scale);
        answers[question.id] = value;
        satisfaction ??= value;
      } else if (question.kind === "nps") {
        npsScore = (index * 3 + question.id.length) % 11;
        answers[question.id] = npsScore;
      } else {
        feedback = syntheticComments[(index + question.id.length) % syntheticComments.length];
        answers[question.id] = feedback;
      }
    }

    npsScore ??= 5 + (index % 6);
    satisfaction ??= Math.max(1, Math.min(5, Math.round(npsScore / 2)));
    const sentiment = npsScore >= 8
      ? "positive"
      : npsScore <= 5
        ? "negative"
        : "neutral";
    feedback ||= syntheticComments[index % syntheticComments.length];
    return {
      id: `simulation-${randomUUID()}`,
      surveyId: survey.id,
      respondentLabel: `Simulated respondent ${String(index + 1).padStart(2, "0")}`,
      segmentId: safeSegments[(index + survey.id.length) % safeSegments.length].id,
      answers,
      npsScore,
      satisfaction,
      sentiment,
      channel: channels[(index + survey.id.length) % channels.length],
      feedback,
      theme: themeFor(feedback),
      createdAt: new Date(Date.now() - index * 4 * 60_000).toISOString(),
      source: "simulation",
    };
  });
}
