// The Express application, without connecting to MongoDB or listening on a port, so tests can use it.
import { config } from "./config/env.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import documentsRouter from "./routes/documents.js";
import chatRouter from "./routes/chat.js";

const app = express();

// Behind a hosting proxy (Render), the visitor's address arrives in X-Forwarded-For.
if (config.isProd) app.set("trust proxy", 1);

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: config.clientOrigin.split(",").map((o) => o.trim()) }));
app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(config.geminiApiKey),
    model: config.geminiModel,
    embeddingModel: config.embeddingModel,
    vectorSearch: config.vectorSearchMode,
    demoOnly: config.demoOnly,
  });
});

app.use("/api/documents", documentsRouter);
app.use("/api/chat", chatRouter);
app.use("/api", (req, res) => res.status(404).json({ error: "Route not found." }));

// Optionally serve the built client (npm run build, then NODE_ENV=production).
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../client/dist");
if (config.isProd && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.use((req, res, next) => (req.method === "GET" ? res.sendFile(path.join(clientDist, "index.html")) : next()));
}

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || (err.code === "LIMIT_FILE_SIZE" ? 413 : 500);
  if (status >= 500) console.error("[error]", err);
  const message =
    err.code === "LIMIT_FILE_SIZE"
      ? `File is too large (limit: ${config.maxUploadMb} MB).`
      : status >= 500 && config.isProd
        ? "Something went wrong on the server."
        : err.message || "Unexpected error.";
  res.status(status).json({ error: message });
});

export default app;
