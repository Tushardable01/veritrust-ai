const MAX_CHARS = 650;

const normalize = (s) => s.replace(/\r/g, "").replace(/[ \t]+/g, " ").trim();

// Splits on sentence boundaries without breaking version numbers like "3.12".
const splitSentences = (text) => text.split(/(?<=[.!?])\s+(?=[A-Z0-9"'(\[#])/).map((s) => s.trim()).filter(Boolean);

function hardSplit(text, max) {
  const out = [];
  for (let i = 0; i < text.length; i += max) out.push(text.slice(i, i + max));
  return out;
}

// Breaks one long paragraph into pieces <= max characters.
function packSentences(paragraph, max) {
  const pieces = [];
  let buf = "";
  for (const sentence of splitSentences(paragraph)) {
    const parts = sentence.length > max ? hardSplit(sentence, max) : [sentence];
    for (const part of parts) {
      if (buf && buf.length + part.length + 1 > max) {
        pieces.push(buf);
        buf = "";
      }
      buf = buf ? `${buf} ${part}` : part;
    }
  }
  if (buf) pieces.push(buf);
  return pieces;
}

/**
 * pages: [{ page: number, text: string }]
 * Returns [{ chunkIndex, content, page, paragraph }] where `paragraph` is the
 * paragraph number (or range) within the whole document the chunk was built from.
 */
export function chunkPages(pages, max = MAX_CHARS) {
  const chunks = [];
  let paragraphNo = 0;

  for (const { page, text } of pages) {
    const paragraphs = text
      .split(/\n\s*\n/)
      .map((p) => normalize(p.replace(/\n/g, " ")))
      .filter(Boolean)
      .reduce((acc, para) => {
        // Keep a markdown heading together with the paragraph it introduces.
        const prev = acc[acc.length - 1];
        if (prev && /^#{1,6}\s[^\n]{0,120}$/.test(prev)) acc[acc.length - 1] = `${prev}\n${para}`;
        else acc.push(para);
        return acc;
      }, []);

    let buf = "";
    let first = null;
    let last = null;

    const flush = () => {
      if (!buf) return;
      chunks.push({ content: buf, page, paragraph: first === last ? `${first}` : `${first}–${last}` });
      buf = "";
      first = last = null;
    };

    for (const paragraph of paragraphs) {
      paragraphNo += 1;
      const pieces = paragraph.length > max ? packSentences(paragraph, max) : [paragraph];
      pieces.forEach((piece, j) => {
        const separator = j === 0 ? "\n\n" : " ";
        if (buf && buf.length + separator.length + piece.length > max) flush();
        if (!buf) first = paragraphNo;
        buf = buf ? `${buf}${separator}${piece}` : piece;
        last = paragraphNo;
      });
    }
    flush();
  }

  return chunks.map((chunk, i) => ({ ...chunk, chunkIndex: i }));
}
