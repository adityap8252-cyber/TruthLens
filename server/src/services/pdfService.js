import fs from 'fs/promises';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const MAX_PAGES = 100;
const PDF_MAGIC_HEADER = '%PDF-';

/**
 * Verifies the uploaded file actually begins with the %PDF- magic bytes.
 */
export async function verifyPdfMagicBytes(filePath) {
  const handle = await fs.open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(5);
    const { bytesRead } = await handle.read(buffer, 0, 5, 0);
    if (bytesRead < 5 || buffer.toString('ascii') !== PDF_MAGIC_HEADER) {
      const err = new Error('Invalid file content. Uploaded file is not a valid PDF.');
      err.statusCode = 400;
      throw err;
    }
  } finally {
    await handle.close();
  }
}

/**
 * Extracts text page-by-page from a PDF so every passage retains its exact 1-based page number.
 */
export async function extractPagesFromPdf(filePath) {
  const fileBuffer = await fs.readFile(filePath);
  const data = new Uint8Array(fileBuffer);

  const loadingTask = getDocument({
    data,
    useSystemFonts: true,
    verbosity: 0,
  });

  const pdfDoc = await loadingTask.promise;

  if (pdfDoc.numPages > MAX_PAGES) {
    const err = new Error(`PDF exceeds the ${MAX_PAGES}-page limit (${pdfDoc.numPages} pages found).`);
    err.statusCode = 400;
    throw err;
  }

  const pages = [];
  let nonEmptyChars = 0;

  for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
    const page = await pdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();
    const rawText = textContent.items.map((item) => item.str || '').join(' ');
    const cleanedText = rawText.replace(/\s+/g, ' ').trim();

    nonEmptyChars += cleanedText.length;
    pages.push({
      pageNumber: pageNum,
      text: cleanedText,
    });
  }

  if (nonEmptyChars === 0) {
    const err = new Error(
      'No selectable text found in this PDF. Scanned image-only PDFs are not supported in v1.'
    );
    err.statusCode = 400;
    throw err;
  }

  return {
    pageCount: pdfDoc.numPages,
    pages,
  };
}
