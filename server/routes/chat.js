import { Router } from "express";
import mongoose from "mongoose";
import { rateLimit } from "express-rate-limit";
import Document from "../models/Document.js";
import VerificationSession from "../models/VerificationSession.js";
import { config } from "../config/env.js";
import { asyncHandler, HttpError } from "../utils/http.js";
import { createDailyLimit } from "../utils/dailyLimit.js";
import { runVerification } from "../services/pipeline.js";

const router = Router();
const dailyCap = createDailyLimit(config.dailyVerifyLimit);

const verifyLimiter = rateLimit({
  windowMs: 60_000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many verification requests. Please wait a minute and try again." },
});

async function getStats(documentId) {
  const [row] = await VerificationSession.aggregate([
    { $match: { documentId: new mongoose.Types.ObjectId(documentId) } },
    {
      $group: {
        _id: null,
        sessions: { $sum: 1 },
        avgTrust: { $avg: "$trustScore" },
        falsePremisesIntercepted: { $sum: { $cond: ["$sycophancyCaught", 1, 0] } },
      },
    },
  ]);
  return {
    sessions: row?.sessions ?? 0,
    avgTrust: row ? Math.round(row.avgTrust) : null,
    falsePremisesIntercepted: row?.falsePremisesIntercepted ?? 0,
  };
}

function requireValidId(id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, "Invalid document id.");
}

router.post(
  "/verify",
  verifyLimiter,
  asyncHandler(async (req, res) => {
    const { documentId, prompt } = req.body ?? {};
    requireValidId(documentId);
    const userPrompt = typeof prompt === "string" ? prompt.trim() : "";
    if (userPrompt.length < 3 || userPrompt.length > 2000) {
      throw new HttpError(400, "Your question must be between 3 and 2000 characters.");
    }
    if (!dailyCap.take().ok) {
      throw new HttpError(429, "The public demo has reached its daily limit. Please try again tomorrow, or run VeriTrust locally with your own API key.");
    }
    if (!(await Document.exists({ _id: documentId }))) throw new HttpError(404, "Document not found.");

    const result = await runVerification({ documentId, userPrompt });
    res.json({ ...result, stats: await getStats(documentId) });
  })
);

router.get(
  "/stats/:documentId",
  asyncHandler(async (req, res) => {
    requireValidId(req.params.documentId);
    res.json(await getStats(req.params.documentId));
  })
);

router.get(
  "/sessions/:documentId",
  asyncHandler(async (req, res) => {
    requireValidId(req.params.documentId);
    const sessions = await VerificationSession.find({ documentId: req.params.documentId }).sort({ createdAt: -1 }).limit(20).lean();
    res.json({ sessions: sessions.map((s) => ({ ...s, id: String(s._id), _id: undefined, __v: undefined })) });
  })
);

export default router;
