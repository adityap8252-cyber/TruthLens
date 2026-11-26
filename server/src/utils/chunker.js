/**
 * Splits extracted PDF pages into overlapping chunks while preserving exact page numbers.
 * Never merges text across page boundaries so citations remain accurate.
 */
export function chunkPages(pages, { maxChars = 1500, overlapChars = 250 } = {}) {
  const chunks = [];
  let chunkIndex = 0;

  for (const page of pages) {
    const text = (page.text || '').trim();
    if (!text) continue;

    if (text.length <= maxChars) {
      chunks.push({
        pageNumber: page.pageNumber,
        chunkIndex: chunkIndex++,
        content: text,
      });
      continue;
    }

    let start = 0;
    while (start < text.length) {
      let end = Math.min(start + maxChars, text.length);

      // Try to end on a sentence or word boundary if we haven't reached the end of the page
      if (end < text.length) {
        const slice = text.slice(start, end);
        const lastPeriod = slice.lastIndexOf('. ');
        const lastSpace = slice.lastIndexOf(' ');

        if (lastPeriod > maxChars * 0.6) {
          end = start + lastPeriod + 1;
        } else if (lastSpace > maxChars * 0.6) {
          end = start + lastSpace;
        }
      }

      const content = text.slice(start, end).trim();
      if (content) {
        chunks.push({
          pageNumber: page.pageNumber,
          chunkIndex: chunkIndex++,
          content,
        });
      }

      if (end >= text.length) break;

      const nextStart = end - overlapChars;
      start = nextStart > start ? nextStart : end;
    }
  }

  return chunks;
}
