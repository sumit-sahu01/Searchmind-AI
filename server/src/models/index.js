import mongoose from "mongoose";
const { Schema, model } = mongoose;
const requiredString = { type: String, required: true };
const owner = { type: Schema.Types.ObjectId, required: true, ref: "User" };
export const User = model(
  "User",
  new Schema(
    {
      name: { ...requiredString, maxLength: 80 },
      email: {
        ...requiredString,
        lowercase: true,
        unique: true,
        maxLength: 254,
      },
      passwordHash: { ...requiredString, select: false },
    },
    { timestamps: true },
  ),
);
const source = new Schema(
  {
    sourceId: { type: Number, required: true, min: 1, max: 5 },
    title: requiredString,
    url: requiredString,
    domain: requiredString,
    snippet: requiredString,
  },
  { _id: false },
);
const message = new Schema(
  {
    role: { ...requiredString, enum: ["user", "assistant"] },
    content: requiredString,
    sources: [source],
    suggestions: [String],
    searchMode: { ...requiredString, enum: ["ai", "web"] },
    model: requiredString,
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);
const conversation = new Schema(
  {
    userId: owner,
    title: { ...requiredString, maxLength: 120 },
    messages: [message],
    isSaved: { type: Boolean, default: false },
  },
  { timestamps: true, optimisticConcurrency: true },
);
conversation.index({ userId: 1, updatedAt: -1 });
conversation.index({ userId: 1, isSaved: 1, updatedAt: -1 });
export const Conversation = model("Conversation", conversation);
const usage = new Schema(
  {
    userId: requiredString,
    date: requiredString,
    requestCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, collection: "usage" },
);
usage.index({ userId: 1, date: 1 }, { unique: true });
usage.index({ updatedAt: 1 }, { expireAfterSeconds: 604800 });
export const Usage = model("Usage", usage);
