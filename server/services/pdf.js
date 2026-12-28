// Import the inner module: the package root runs a debug routine under ESM.
import pdfParse from "pdf-parse/lib/pdf-parse.js";
import { HttpError } from "../utils/http.js";

/** Returns [{ page, text }] with one entry per PDF page. */
export async function extractPdfPages(buffer) {
  const pages = [];

  const renderPage = async (pageData) => {
    const content = await pageData.getTextContent({ normalizeWhitespace: false, disableCombineTextItems: false });
    let lastY = null;
    let text = "";
    for (const item of content.items) {
      const y = item.transform[5];
      text += lastY === null || lastY === y ? item.str : `\n${item.str}`;
      lastY = y;
    }
    pages.push(text);
    return text;
  };

  try {
    await pdfParse(buffer, { pagerender: renderPage });
  } catch (err) {
    throw new HttpError(400, `Could not read this PDF: ${err?.message ?? "unknown error"}`);
  }

  return pages.map((text, i) => ({ page: i + 1, text })).filter((p) => p.text.trim());
}
