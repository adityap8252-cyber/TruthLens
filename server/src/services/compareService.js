import mongoose from 'mongoose';
import { diffArrays } from 'diff';
import { Document } from '../models/Document.js';
import { generateChatCompletion } from './ollamaService.js';

const MAX_DIFF_CHARS_FOR_LLM = 6000;

/**
 * Breaks extracted pages into sentence-level units while keeping each sentence's page number.
 */
function extractSentencesWithPages(pages) {
  const entries = [];
  for (const page of pages || []) {
    const text = (page.text || '').trim();
    if (!text) continue;

    // Split on sentence boundaries while keeping meaningful clauses
    const parts = text
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const sentence of parts) {
      entries.push({
        pageNumber: page.pageNumber,
        text: sentence,
      });
    }
  }
  return entries;
}

/**
 * Compares two user-owned documents, returning deterministic page-tagged diff blocks
 * plus an Ollama-generated executive summary.
 */
export async function compareDocuments({ userId, docIdA, docIdB, focus = '' }) {
  if (!mongoose.Types.ObjectId.isValid(docIdA) || !mongoose.Types.ObjectId.isValid(docIdB)) {
    const err = new Error('Invalid document ID(s) provided.');
    err.statusCode = 400;
    throw err;
  }

  if (String(docIdA) === String(docIdB)) {
    const err = new Error('Please select two different documents to compare.');
    err.statusCode = 400;
    throw err;
  }

  // IDOR protection: verify ownership of both documents
  const docs = await Document.find({
    _id: { $in: [docIdA, docIdB] },
    userId,
    status: 'ready',
  }).select('+pages');

  const docA = docs.find((d) => d._id.toString() === String(docIdA));
  const docB = docs.find((d) => d._id.toString() === String(docIdB));

  if (!docA || !docB) {
    const err = new Error('One or both documents were not found.');
    err.statusCode = 404;
    throw err;
  }

  const entriesA = extractSentencesWithPages(docA.pages);
  const entriesB = extractSentencesWithPages(docB.pages);

  const textsA = entriesA.map((e) => e.text);
  const textsB = entriesB.map((e) => e.text);

  const diffResult = diffArrays(textsA, textsB);

  const changes = [];
  let indexA = 0;
  let indexB = 0;

  for (const part of diffResult) {
    if (part.removed) {
      for (const line of part.value) {
        const entry = entriesA[indexA++];
        changes.push({
          type: 'removed',
          pageNumber: entry?.pageNumber || 1,
          text: line,
        });
      }
    } else if (part.added) {
      for (const line of part.value) {
        const entry = entriesB[indexB++];
        changes.push({
          type: 'added',
          pageNumber: entry?.pageNumber || 1,
          text: line,
        });
      }
    } else {
      indexA += part.value.length;
      indexB += part.value.length;
    }
  }

  if (changes.length === 0) {
    return {
      docA: { _id: docA._id, originalName: docA.originalName, pageCount: docA.pageCount },
      docB: { _id: docB._id, originalName: docB.originalName, pageCount: docB.pageCount },
      identical: true,
      summary: 'No textual differences were detected between these two documents.',
      changes: [],
    };
  }

  // Build a bounded diff block for the local LLM
  let diffText = '';
  for (const ch of changes) {
    const tag = ch.type === 'added' ? `[+ ADDED in Doc B, Page ${ch.pageNumber}]` : `[- REMOVED from Doc A, Page ${ch.pageNumber}]`;
    const line = `${tag} ${ch.text}\n`;
    if (diffText.length + line.length > MAX_DIFF_CHARS_FOR_LLM) {
      diffText += '\n... (additional changes truncated to fit context window) ...';
      break;
    }
    diffText += line;
  }

  const focusInstruction = focus.trim()
    ? `Pay special attention to changes related to: "${focus.trim()}".`
    : 'Summarize the most important changes across the documents.';

  const systemPrompt = [
    'You are TruthLens, an evidence-based document version comparison assistant.',
    'Compare Version A and Version B using ONLY the diff lines inside <diff>...</diff>.',
    'Organize your response into three clear sections: **Added**, **Removed**, and **Key Takeaways**.',
    'Always cite the page number from the diff tags (e.g., [Doc B, Page 3] or [Doc A, Page 2]).',
    'Do not invent changes that are not in <diff>.',
    focusInstruction,
  ].join(' ');

  const userPrompt = `Version A: ${docA.originalName}\nVersion B: ${docB.originalName}\n\n<diff>\n${diffText}\n</diff>`;

  const summary = await generateChatCompletion(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    { temperature: 0.1 }
  );

  return {
    docA: { _id: docA._id, originalName: docA.originalName, pageCount: docA.pageCount },
    docB: { _id: docB._id, originalName: docB.originalName, pageCount: docB.pageCount },
    identical: false,
    summary,
    changes: changes.slice(0, 100),
  };
}
