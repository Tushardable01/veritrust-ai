import { config } from "./config/env.js";
import { connectDB } from "./config/db.js";
import app from "./app.js";

try {
  await connectDB();
} catch (err) {
  console.error(`[db] Could not connect to MongoDB at ${config.mongoUri}\n     ${err.message}`);
  console.error("     Start MongoDB locally, or set MONGODB_URI in server/.env to an Atlas connection string.");
  process.exit(1);
}

if (!config.geminiApiKey) console.warn("[warn] GEMINI_API_KEY is not set. Upload and verify requests will fail until you add it to server/.env.");

app.listen(config.port, () => console.log(`[server] VeriTrust API listening on http://localhost:${config.port}`));
