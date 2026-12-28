import { Router } from "express";
import multer from "multer";
import mongoose from "mongoose";
import Document from "../models/Document.js";
import Chunk from "../models/Chunk.js";
import VerificationSession from "../models/VerificationSession.js";
import { config } from "../config/env.js";
import { asyncHandler, HttpError } from "../utils/http.js";
import { ingestDocument } from "../services/ingest.js";
import { extractPdfPages } from "../services/pdf.js";
import { DEMO } from "../data/demo.js";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const ok = /\.(txt|md|markdown|pdf)$/i.test(file.originalname);
    cb(ok ? null : new HttpError(400, "Only .txt, .md and .pdf files are supported."), ok);
  },
});

async function present(doc) {
  const chunks = await Chunk.find({ documentId: doc._id }).sort({ chunkIndex: 1 }).lean();
  return {
    id: String(doc._id),
    title: doc.title,
    fileName: doc.fileName,
    createdAt: doc.createdAt,
    chunkCount: chunks.length,
    chunks: chunks.map((c) => ({
      id: String(c._id),
      chunkIndex: c.chunkIndex,
      content: c.content,
      page: c.page,
      paragraph: c.paragraph,
    })),
  };
}

// In the public demo, strangers may not add or remove documents (that would spend the shared API quota).
function blockedInDemo(req, res, next) {
  if (!config.demoOnly) return next();
  next(new HttpError(403, "Uploading and deleting documents is switched off in the public demo. Use “Load Demo”, or run VeriTrust locally with your own files."));
}

function requireValidId(id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, "Invalid document id.");
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const docs = await Document.find().select("title fileName chunkCount createdAt").sort({ createdAt: -1 }).limit(20).lean();
    res.json({ documents: docs.map((d) => ({ id: String(d._id), title: d.title, fileName: d.fileName, chunkCount: d.chunkCount, createdAt: d.createdAt })) });
  })
);

router.post(
  "/upload",
  blockedInDemo,
  upload.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new HttpError(400, "No file received. Send multipart/form-data with a 'file' field.");
    const name = req.file.originalname;
    const pages = /\.pdf$/i.test(name)
      ? await extractPdfPages(req.file.buffer)
      : [{ page: 1, text: req.file.buffer.toString("utf8") }];
    const doc = await ingestDocument({ title: name.replace(/\.[^.]+$/, ""), fileName: name, pages });
    res.status(201).json({ document: await present(doc) });
  })
);

router.post(
  "/text",
  blockedInDemo,
  asyncHandler(async (req, res) => {
    const { title, text } = req.body ?? {};
    if (typeof text !== "string" || text.trim().length < 20) throw new HttpError(400, "Paste at least 20 characters of text.");
    if (text.length > 200_000) throw new HttpError(413, "Pasted text is too long (limit: 200,000 characters).");
    const cleanTitle = typeof title === "string" && title.trim() ? title.trim() : "Pasted text";
    const doc = await ingestDocument({ title: cleanTitle, fileName: "pasted-text.txt", pages: [{ page: 1, text }] });
    res.status(201).json({ document: await present(doc) });
  })
);

router.post(
  "/demo",
  asyncHandler(async (req, res) => {
    let doc = await Document.findOne({ fileName: DEMO.fileName });
    if (doc && !(await Chunk.exists({ documentId: doc._id }))) {
      await Document.deleteOne({ _id: doc._id });
      doc = null;
    }
    if (!doc) doc = await ingestDocument({ title: DEMO.title, fileName: DEMO.fileName, pages: [{ page: 1, text: DEMO.text }] });
    res.json({ document: await present(doc), demoPrompt: DEMO.prompt });
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    requireValidId(req.params.id);
    const doc = await Document.findById(req.params.id).select("-rawText").lean();
    if (!doc) throw new HttpError(404, "Document not found.");
    res.json({ document: await present(doc) });
  })
);

router.delete(
  "/:id",
  blockedInDemo,
  asyncHandler(async (req, res) => {
    requireValidId(req.params.id);
    const doc = await Document.findByIdAndDelete(req.params.id);
    if (!doc) throw new HttpError(404, "Document not found.");
    await Promise.all([Chunk.deleteMany({ documentId: doc._id }), VerificationSession.deleteMany({ documentId: doc._id })]);
    res.json({ ok: true });
  })
);

export default router;
