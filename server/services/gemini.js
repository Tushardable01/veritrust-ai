import { GoogleGenAI } from "@google/genai";
import { config } from "../config/env.js";
import { HttpError } from "../utils/http.js";

const FALLBACK_EMBEDDING_MODEL = "gemini-embedding-001";
const EMBED_BATCH_SIZE = 100;

let client = null;
let activeEmbeddingModel = config.embeddingModel;

function getClient() {
  if (!config.geminiApiKey) {
    throw new HttpError(500, "GEMINI_API_KEY is not set. Add it to server/.env and restart the server.");
  }
  if (!client) client = new GoogleGenAI({ apiKey: config.geminiApiKey });
  return client;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const statusOf = (err) => Number(err?.status ?? err?.code ?? err?.error?.code ?? 0);

// Google names the quota in the error body, for example "GenerateRequestsPerDayPerProjectPerModel-FreeTier".
const isDailyQuota = (err) => /per ?day|daily/i.test(err?.message ?? "");

function toHttpError(err) {
  if (err instanceof HttpError) return err;
  const status = statusOf(err);
  const detail = err?.message ?? "unknown error";
  if (status === 429) {
    return new HttpError(
      429,
      isDailyQuota(err)
        ? "Gemini daily quota is used up for this model. It resets once a day (around midnight Pacific time). Wait, switch GEMINI_MODEL, or use a billed key."
        : "Gemini rate limit reached. Wait a moment and try again."
    );
  }
  if (status === 400 || status === 401 || status === 403) {
    return new HttpError(502, `Gemini rejected the request (${status}). Check GEMINI_API_KEY and model names. ${detail}`);
  }
  return new HttpError(502, `Gemini request failed: ${detail}`);
}

async function withRetry(fn, attempts = 3) {
  let lastError;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const retryable = [429, 500, 502, 503, 504].includes(statusOf(err)) && !isDailyQuota(err);
      if (!retryable || i === attempts - 1) break;
      await sleep(900 * 2 ** i);
    }
  }
  throw toHttpError(lastError);
}

/** Calls Gemini with a strict JSON schema and returns the parsed object. */
export async function generateJSON({ system, prompt, schema }) {
  const response = await withRetry(() =>
    getClient().models.generateContent({
      model: config.geminiModel,
      contents: prompt,
      config: {
        systemInstruction: system,
        responseMimeType: "application/json",
        responseSchema: schema,
        // Gemini 3.5+ models reject custom sampling values, so only send one if GEMINI_TEMPERATURE is set.
        ...(config.geminiTemperature !== null ? { temperature: config.geminiTemperature } : {}),
      },
    })
  );

  const raw = (response.text ?? "").trim();
  if (!raw) throw new HttpError(502, "Gemini returned an empty response (it may have been blocked by safety filters).");

  try {
    return JSON.parse(raw);
  } catch {
    const cleaned = raw.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    try {
      return JSON.parse(cleaned);
    } catch {
      throw new HttpError(502, "Gemini returned malformed JSON. Please try again.");
    }
  }
}

async function embedBatch(batch, taskType) {
  const run = (model) =>
    withRetry(() =>
      getClient().models.embedContent({
        model,
        contents: batch,
        config: {
          taskType,
          ...(model.startsWith("gemini-embedding") ? { outputDimensionality: config.embeddingDimensions } : {}),
        },
      })
    );

  let response;
  try {
    response = await run(activeEmbeddingModel);
  } catch (err) {
    const retired = /not[ _]found|404|no longer|deprecat|not supported/i.test(err?.message ?? "");
    if (!retired || activeEmbeddingModel === FALLBACK_EMBEDDING_MODEL) throw err;
    console.warn(`[gemini] embedding model "${activeEmbeddingModel}" is unavailable; switching to ${FALLBACK_EMBEDDING_MODEL}`);
    activeEmbeddingModel = FALLBACK_EMBEDDING_MODEL;
    response = await run(activeEmbeddingModel);
  }

  const vectors = (response.embeddings ?? []).map((e) => e.values);
  if (vectors.length !== batch.length || vectors.some((v) => !v?.length)) {
    throw new HttpError(502, "Gemini returned an unexpected number of embeddings.");
  }
  return vectors;
}

/** taskType: "RETRIEVAL_DOCUMENT" for chunks, "RETRIEVAL_QUERY" for user queries. */
export async function embedTexts(texts, taskType = "RETRIEVAL_DOCUMENT") {
  const vectors = [];
  for (let i = 0; i < texts.length; i += EMBED_BATCH_SIZE) {
    vectors.push(...(await embedBatch(texts.slice(i, i + EMBED_BATCH_SIZE), taskType)));
  }
  return vectors;
}
