import Document from "../models/Document.js";
import Chunk from "../models/Chunk.js";
import { HttpError } from "../utils/http.js";
import { chunkPages } from "./chunker.js";
import { embedTexts } from "./gemini.js";

const MAX_CHARS_TOTAL = 500_000;

/** Chunks, embeds and stores a document. Embeds first so a Gemini failure leaves nothing behind. */
export async function ingestDocument({ title, fileName, pages }) {
  const rawText = pages.map((p) => p.text).join("\n\n").trim();
  if (rawText.length < 20) throw new HttpError(400, "No readable text found. Scanned PDFs need OCR before upload.");
  if (rawText.length > MAX_CHARS_TOTAL) throw new HttpError(413, "Document is too large (limit: 500,000 characters).");

  const pieces = chunkPages(pages);
  const vectors = await embedTexts(pieces.map((p) => p.content), "RETRIEVAL_DOCUMENT");

  const doc = await Document.create({
    title: (title || fileName || "Untitled").slice(0, 200),
    fileName,
    rawText,
    chunkCount: pieces.length,
  });

  try {
    await Chunk.insertMany(
      pieces.map((piece, i) => ({
        documentId: doc._id,
        chunkIndex: piece.chunkIndex,
        content: piece.content,
        page: piece.page,
        paragraph: piece.paragraph,
        embedding: vectors[i],
      }))
    );
  } catch (err) {
    await Document.deleteOne({ _id: doc._id });
    throw err;
  }

  return doc;
}
