import mongoose from "mongoose";

const SentenceSchema = new mongoose.Schema(
  {
    text: { type: String, required: true },
    status: { type: String, enum: ["VERIFIED", "INFERRED", "CONTRADICTED"], required: true },
    citationChunkId: { type: String, default: null },
    confidenceScore: { type: Number, min: 0, max: 1, default: 0 },
    reasoning: { type: String, default: "" },
  },
  { _id: false }
);

const RetrievedSchema = new mongoose.Schema(
  { chunkId: String, chunkIndex: Number, score: Number },
  { _id: false }
);

const VerificationSessionSchema = new mongoose.Schema({
  documentId: { type: mongoose.Schema.Types.ObjectId, ref: "Document", required: true, index: true },
  userPrompt: { type: String, required: true },
  extractedPremises: { type: [String], default: [] },
  retrievedChunks: { type: [RetrievedSchema], default: [] },
  premiseCheck: { type: mongoose.Schema.Types.Mixed, default: {} },
  sentences: { type: [SentenceSchema], default: [] },
  trustScore: { type: Number, min: 0, max: 100, default: 0 },
  sycophancyCaught: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("VerificationSession", VerificationSessionSchema);
