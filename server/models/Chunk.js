import mongoose from "mongoose";

const ChunkSchema = new mongoose.Schema({
  documentId: { type: mongoose.Schema.Types.ObjectId, ref: "Document", required: true, index: true },
  chunkIndex: { type: Number, required: true },
  content: { type: String, required: true },
  page: { type: Number, default: 1 },
  paragraph: { type: String, default: "" },
  // Hidden by default so API responses stay small; opt in with .select("+embedding")
  embedding: { type: [Number], select: false },
});

ChunkSchema.index({ documentId: 1, chunkIndex: 1 });

export default mongoose.model("Chunk", ChunkSchema);
