import assert from "node:assert/strict";
import { chromium } from "playwright";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:4056";

async function getJson(path) {
  const response = await fetch(new URL(path, baseUrl), { cache: "no-store" });
  const payload = await response.json();
  assert.equal(response.status, 200, `${path} should return HTTP 200`);
  return payload;
}

async function readDownload(download) {
  const stream = await download.createReadStream();
  let contents = "";
  for await (const chunk of stream) contents += chunk.toString();
  return contents;
}

const health = await getJson("/api/health");
assert.equal(health.database, "connected");
const { surveys } = await getJson("/api/surveys");
const survey = surveys.find((item) => item.id === "survey-customer-pulse");
assert.ok(survey, "seeded customer pulse survey should exist");
const { settings: originalSettings } = await getJson("/api/settings");

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN ?? "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const context = await browser.newContext({ acceptDownloads: true });
const page = await context.newPage();
const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));

try {
  await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  await page.getByText("Total responses", { exact: true }).waitFor();

  await page.getByRole("button", { name: "Projects", exact: true }).click();
  await page.locator(".survey-name-cell").filter({ hasText: survey.title }).click();
  await page.getByRole("button", { name: "Text entry", exact: true }).click();
  const lastQuestion = page.getByLabel("Question 6 prompt");
  await lastQuestion.fill("What is one helpful follow-up idea?");
  await page.locator(".builder-question-card .required-toggle input").nth(5).check();
  await page.getByRole("button", { name: "Move question 6 up" }).click();
  await page.getByRole("button", { name: "Move question 5 down" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByRole("button", { name: "Preview", exact: true }).click();

  const preview = page.getByRole("dialog", { name: "Preview survey" });
  await preview.waitFor();
  await preview.locator(".preview-question").nth(0).getByRole("button", { name: "5", exact: true }).click();
  await preview.getByRole("button", { name: "Very easy", exact: true }).click();
  await preview.getByRole("button", { name: "Product quality", exact: true }).click();
  await preview.locator(".preview-question").nth(4).getByRole("button", { name: "10", exact: true }).click();
  await preview.locator("textarea").nth(1).fill("A useful local preview response.");
  await preview.getByRole("button", { name: "Submit preview" }).click();
  await preview.getByText("Thank you for sharing").waitFor();
  assert.match(await preview.innerText(), /was not saved to the response database/i);
  await preview.getByRole("button", { name: "Done" }).click();

  const localPreview = await context.newPage();
  await localPreview.goto(`${baseUrl}/?survey=${encodeURIComponent(survey.id)}&preview=1`, { waitUntil: "domcontentloaded" });
  await localPreview.getByRole("dialog", { name: "Preview survey" }).waitFor();
  await localPreview.close();

  await page.getByRole("button", { name: "Distribute", exact: true }).click();
  const distribution = page.getByRole("dialog", { name: "Local distribution simulation" });
  await distribution.getByRole("button", { name: "Run simulation" }).click();
  await page.getByText(/12 synthetic responses added/i).waitFor();
  await page.getByRole("heading", { name: "Response explorer" }).waitFor();

  await page.getByLabel("Filter responses by survey").selectOption(survey.id);
  await page.getByLabel("Filter responses by segment").selectOption("segment-new");
  await page.getByLabel("Filter responses by channel").selectOption("In-product");
  const today = new Date().toISOString().slice(0, 10);
  await page.getByLabel("Filter from date").fill(today);
  await page.getByLabel("Filter to date").fill(today);
  await page.getByLabel("Minimum score").fill("0");
  await page.getByLabel("Maximum score").fill("10");
  await page.waitForTimeout(350);
  assert.ok(await page.locator(".response-list .response-row").count() > 0, "combined response filters should match simulated data");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: /Export CSV/ }).click(),
  ]);
  assert.equal(download.suggestedFilename(), "qualtrics-reference-responses.csv");
  const csv = await readDownload(download);
  assert.match(csv, /Channel/);
  assert.match(csv, /Synthetic respondent/);

  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  await page.getByRole("heading", { name: "Experience dashboard" }).waitFor();
  assert.match(await page.locator(".analytics-kpis").innerText(), /Net promoter score/);

  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const workspaceName = page.getByLabel("Workspace name");
  await workspaceName.fill("Smoke persisted workspace");
  await page.getByRole("button", { name: "Save settings" }).click();
  await page.getByText("Workspace settings saved").waitFor();
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByText("Total responses", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  assert.equal(await page.getByLabel("Workspace name").inputValue(), "Smoke persisted workspace");

  await page.getByLabel("Workspace name").fill(originalSettings.workspaceName);
  await page.getByRole("button", { name: "Save settings" }).click();
  await page.getByText("Workspace settings saved").waitFor();

  await page.getByRole("button", { name: "Audiences", exact: true }).click();
  await page.getByRole("heading", { name: "Understand every audience" }).waitFor();
  await page.locator(".audience-card").filter({ hasText: "New customers" }).click();
  await page.getByRole("heading", { name: "Response explorer" }).waitFor();

  await page.getByRole("button", { name: "Activity", exact: true }).click();
  await page.getByRole("heading", { name: "Activity", exact: true }).waitFor();
  await page.getByText("Simulation completed", { exact: true }).first().waitFor();
  assert.deepEqual(pageErrors, [], `browser page errors: ${pageErrors.join("; ")}`);

  const dashboard = await getJson("/api/dashboard");
  assert.ok(dashboard.dashboard.totalResponses >= 96);
  const activity = await getJson("/api/activity");
  assert.ok(activity.activity.some((event) => event.action === "Simulation completed"));
  const exportResponse = await fetch(new URL("/api/responses/export?surveyId=survey-customer-pulse", baseUrl));
  assert.equal(exportResponse.status, 200);
  assert.match(exportResponse.headers.get("content-type") ?? "", /text\/csv/);

  console.log("Browser and API smoke passed: library → builder/reorder → preview → simulation → filters → CSV → dashboard → settings/reload → segments → activity.");
} finally {
  await browser.close();
  await fetch(new URL(`/api/surveys/${encodeURIComponent(survey.id)}`, baseUrl), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: survey.title,
      description: survey.description,
      status: survey.status,
      folder: survey.folder,
      questions: survey.questions,
    }),
  });
  await fetch(new URL("/api/settings", baseUrl), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(originalSettings),
  });
}
