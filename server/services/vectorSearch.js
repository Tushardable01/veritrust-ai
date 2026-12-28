import mongoose from "mongoose";
import Chunk from "../models/Chunk.js";
import { config } from "../config/env.js";

const looksLikeAtlas = /mongodb\+srv:|mongodb\.net/i.test(config.mongoUri);
let atlasDisabled = false;

export function cosine(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

async function atlasSearch(documentId, vector, k) {
  return Chunk.aggregate([
    {
      $vectorSearch: {
        index: config.atlasVectorIndex,
        path: "embedding",
        queryVector: vector,
        numCandidates: Math.max(k * 20, 100),
        limit: k,
        filter: { documentId: new mongoose.Types.ObjectId(documentId) },
      },
    },
    { $project: { content: 1, chunkIndex: 1, page: 1, paragraph: 1, score: { $meta: "vectorSearchScore" } } },
  ]);
}

function localSearch(chunks, vector, k) {
  return chunks
    .map((c) => ({ _id: c._id, content: c.content, chunkIndex: c.chunkIndex, page: c.page, paragraph: c.paragraph, score: cosine(vector, c.embedding) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

/**
 * Reciprocal-rank fusion: merges several ranked lists of hits (one per query vector) into one list of at most k chunks.
 * A chunk found by several queries is counted once, keeps its best similarity, and ranks higher.
 * Exported so it can be tested without a database.
 */
export function fuseRankings(rankings, k) {
  const fused = new Map();
  for (const list of rankings) {
    list.forEach((hit, rank) => {
      const id = String(hit._id);
      const entry = fused.get(id) ?? { chunkId: id, chunkIndex: hit.chunkIndex, content: hit.content, page: hit.page ?? 1, paragraph: hit.paragraph ?? "", score: 0, rrf: 0 };
      entry.rrf += 1 / (60 + rank + 1);
      entry.score = Math.max(entry.score, hit.score);
      fused.set(id, entry);
    });
  }

  return [...fused.values()]
    .sort((a, b) => b.rrf - a.rrf || b.score - a.score)
    .slice(0, k)
    .map(({ rrf, ...chunk }) => ({ ...chunk, score: Number(chunk.score.toFixed(4)) }));
}

/**
 * Retrieves the top-k chunks of one document for several query vectors
 * (the user query plus each extracted premise) and fuses the rankings with
 * reciprocal-rank fusion, so evidence for a premise is not crowded out by
 * chunks that only match the question.
 */
export async function searchChunks(documentId, vectors, k = config.topK) {
  let localCache = null;
  const loadLocal = () => (localCache ??= Chunk.find({ documentId }).select("+embedding").lean().exec());

  const searchOne = async (vector) => {
    const wantAtlas = config.vectorSearchMode === "atlas" || (config.vectorSearchMode === "auto" && looksLikeAtlas);
    if (wantAtlas && !atlasDisabled && config.vectorSearchMode !== "local") {
      try {
        const hits = await atlasSearch(documentId, vector, k);
        // Atlas reports cosine as (1 + cos) / 2; convert back so "% match" means the same in both modes.
        if (hits.length) return hits.map((h) => ({ ...h, score: h.score * 2 - 1 }));
      } catch (err) {
        console.warn(`[vector] Atlas $vectorSearch unavailable, using local cosine similarity: ${err.message}`);
        if (config.vectorSearchMode === "auto") atlasDisabled = true;
      }
    }
    return localSearch(await loadLocal(), vector, k);
  };

  const rankings = await Promise.all(vectors.map(searchOne));

  return fuseRankings(rankings, k);
}
