import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { segmentFixtures, surveyFixtures } from "@/lib/fixtures";
import { makeSimulatedResponses } from "@/lib/simulation";
import { responseQuerySchema, surveyQuestionSchema } from "@/lib/validation";

describe("survey question validation", () => {
  it("requires at least two options for a choice question", () => {
    const result = surveyQuestionSchema.safeParse({
      id: "question-choice",
      kind: "choice",
      prompt: "Choose an option",
      required: true,
      choices: ["Only one"],
      scale: 5,
    });

    assert.equal(result.success, false);
  });

  it("keeps NPS on the standard zero-to-ten scale", () => {
    const result = surveyQuestionSchema.safeParse({
      id: "question-nps",
      kind: "nps",
      prompt: "How likely are you to recommend us?",
      required: true,
      choices: [],
      scale: 5,
    });

    assert.equal(result.success, false);
  });
});

describe("response filter validation", () => {
  it("rejects inverted dates and score ranges", () => {
    const result = responseQuerySchema.safeParse({
      fromDate: "2026-12-10",
      toDate: "2026-12-01",
      minScore: "9",
      maxScore: "4",
    });

    assert.equal(result.success, false);
  });

  it("accepts supported channels and numeric score bounds", () => {
    const result = responseQuerySchema.safeParse({
      channel: "In-product",
      minScore: "4",
      maxScore: "8",
    });

    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.data.minScore, 4);
      assert.equal(result.data.channel, "In-product");
    }
  });
});

describe("local response simulation", () => {
  it("creates the requested number of fictional responses without contact fields", () => {
    const survey = surveyFixtures.find((item) => item.status === "active");
    assert.ok(survey);

    const responses = makeSimulatedResponses(survey, segmentFixtures, 7);
    assert.equal(responses.length, 7);
    assert.ok(responses.every((response) => response.source === "simulation"));
    assert.ok(responses.every((response) => response.respondentLabel.startsWith("Simulated respondent")));
    assert.ok(responses.every((response) => response.channel));
    assert.ok(responses.every((response) => !("email" in response) && !("phone" in response)));
    assert.ok(responses.every((response) => response.surveyId === survey.id));
  });
});
