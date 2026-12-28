import dotenv from "dotenv";

dotenv.config({ quiet: true });

const num = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export const config = {
  port: num(process.env.PORT, 5000),
  isProd: process.env.NODE_ENV === "production",
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  mongoUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/veritrust",
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  geminiTemperature: Number.isFinite(parseFloat(process.env.GEMINI_TEMPERATURE)) ? parseFloat(process.env.GEMINI_TEMPERATURE) : null,
  geminiModel: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  embeddingModel: process.env.EMBEDDING_MODEL || "gemini-embedding-001",
  embeddingDimensions: num(process.env.EMBEDDING_DIMENSIONS, 768),
  vectorSearchMode: (process.env.VECTOR_SEARCH_MODE || "auto").toLowerCase(),
  atlasVectorIndex: process.env.ATLAS_VECTOR_INDEX || "chunk_vector_index",
  topK: num(process.env.TOP_K, 5),
  // Public-demo protection: no uploads or deletes, and a cap on verifications per day across all visitors.
  demoOnly: ["1", "true", "yes"].includes(String(process.env.DEMO_ONLY ?? "").toLowerCase()),
  dailyVerifyLimit: Math.max(0, Math.floor(Number(process.env.DAILY_VERIFY_LIMIT)) || 0),
  maxUploadMb: num(process.env.MAX_UPLOAD_MB, 10),
};
