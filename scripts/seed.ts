import mongoose from "mongoose";
import { connectToDatabase } from "../src/lib/db";
import {
  auditFixtures,
  responseFixtures,
  segmentFixtures,
  settingsFixture,
  surveyFixtures,
} from "../src/lib/fixtures";
import {
  AuditModel,
  ResponseModel,
  SegmentModel,
  SettingsModel,
  SurveyModel,
} from "../src/lib/models";

async function seed() {
  await connectToDatabase();
  await SurveyModel.bulkWrite(surveyFixtures.map(({ id, createdAt, updatedAt, ...survey }) => ({
    updateOne: {
      filter: { _id: id },
      update: {
        $set: { ...survey, updatedAt: new Date(updatedAt) },
        $setOnInsert: { createdAt: new Date(createdAt) },
      },
      upsert: true,
    },
  })));
  await SegmentModel.bulkWrite(segmentFixtures.map(({ id, ...segment }) => ({
    updateOne: { filter: { _id: id }, update: { $set: segment }, upsert: true },
  })));
  await ResponseModel.bulkWrite(responseFixtures.map(({ id, createdAt, ...response }) => ({
    updateOne: {
      filter: { _id: id },
      update: { $set: { ...response, createdAt: new Date(createdAt) } },
      upsert: true,
    },
  })));
  await AuditModel.bulkWrite(auditFixtures.map(({ id, createdAt, ...event }) => ({
    updateOne: {
      filter: { _id: id },
      update: { $set: { ...event, createdAt: new Date(createdAt) } },
      upsert: true,
    },
  })));
  await SettingsModel.updateOne(
    { _id: "workspace-default" },
    { $setOnInsert: settingsFixture },
    { upsert: true },
  );

  const [surveys, questions, responses, segments, auditEvents] = await Promise.all([
    SurveyModel.countDocuments(),
    SurveyModel.aggregate<{ count: number }>([{ $unwind: "$questions" }, { $count: "count" }])
      .then((rows) => rows[0]?.count ?? 0),
    ResponseModel.countDocuments(),
    SegmentModel.countDocuments(),
    AuditModel.countDocuments(),
  ]);
  console.log(
    "Seed complete in qualtrics_ref: " + surveys + " surveys, " + questions +
      " questions, " + responses + " synthetic responses, " + segments + " segments, " +
      auditEvents + " audit events.",
  );
}

seed()
  .catch((error: unknown) => {
    console.error("Seed failed.", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
