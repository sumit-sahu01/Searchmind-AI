import "dotenv/config";
import mongoose from "mongoose";
import { Conversation } from "../src/models/index.js";
try {
  await mongoose.connect(process.env.MONGODB_URI, {
    autoIndex: false,
    autoCreate: false,
    serverSelectionTimeoutMS: 7000,
  });
  const userId = new mongoose.Types.ObjectId(
    process.env.EXPLAIN_USER_ID || undefined,
  );
  for (const saved of [false, true]) {
    const report = await Conversation.find(
      { userId, ...(saved ? { isSaved: true } : {}) },
      "title isSaved updatedAt",
    )
      .sort({ updatedAt: -1, _id: -1 })
      .limit(26)
      .maxTimeMS(5000)
      .explain("executionStats");
    const { nReturned, totalDocsExamined, totalKeysExamined } =
      report.executionStats;
    console.log({
      saved,
      nReturned,
      totalDocsExamined,
      totalKeysExamined,
      hasSort: JSON.stringify(report.queryPlanner.winningPlan).includes(
        '"SORT"',
      ),
      indexScan: JSON.stringify(report.queryPlanner.winningPlan).includes(
        "IXSCAN",
      ),
    });
  }
} catch {
  console.error("Explain unavailable. Check Atlas settings and permissions.");
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
