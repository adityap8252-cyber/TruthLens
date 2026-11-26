import fs from 'fs/promises';
import mongoose from 'mongoose';
import { Document } from '../models/Document.js';
import { Chunk } from '../models/Chunk.js';
import { extractPagesFromPdf, verifyPdfMagicBytes } from '../services/pdfService.js';
import { chunkPages } from '../utils/chunker.js';
import { generateEmbedding } from '../services/ollamaService.js';

async function safeUnlink(filePath) {
  if (!filePath) return;
  try {
    await fs.unlink(filePath);
  } catch {
    // Ignore if already deleted
  }
}

/**
 * Runs PDF page extraction, chunking, and Ollama embedding asynchronously after the
 * upload HTTP request has already returned 202 Accepted.
 */
async function processDocumentInBackground({ docId, userId, storagePath }) {
  try {
    const { pageCount, pages } = await extractPagesFromPdf(storagePath);
    const rawChunks = chunkPages(pages);

    if (rawChunks.length === 0) {
      throw new Error('No indexable text chunks could be generated from this PDF.');
    }

    // Generate embeddings sequentially to keep memory/CPU usage smooth on 8 GB RAM
    const embeddedChunks = [];
    for (const chunk of rawChunks) {
      // Stop early if the user deleted the document mid-processing
      const stillExists = await Document.exists({ _id: docId, userId });
      if (!stillExists) {
        await safeUnlink(storagePath);
        return;
      }

      const embedding = await generateEmbedding(chunk.content, 'document');
      embeddedChunks.push({
        documentId: docId,
        userId,
        pageNumber: chunk.pageNumber,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        embedding,
      });
    }

    const updated = await Document.findOneAndUpdate(
      { _id: docId, userId },
      {
        pageCount,
        chunkCount: embeddedChunks.length,
        pages,
        status: 'ready',
        errorMessage: '',
      },
      { new: true }
    );

    if (!updated) {
      await safeUnlink(storagePath);
      return;
    }

    await Chunk.insertMany(embeddedChunks);
  } catch (err) {
    console.error(`Background ingestion failed for document ${docId}:`, err.message);
    await Chunk.deleteMany({ documentId: docId }).catch(() => {});
    await Document.findByIdAndUpdate(docId, {
      status: 'failed',
      errorMessage: err.message || 'Document processing failed.',
    }).catch(() => {});
    await safeUnlink(storagePath);
  }
}

export async function uploadDocument(req, res, next) {
  if (!req.file) {
    return res.status(400).json({ error: 'Please select a PDF file to upload.' });
  }

  const { originalname, filename, path: storagePath, size } = req.file;

  try {
    await verifyPdfMagicBytes(storagePath);

    const doc = await Document.create({
      userId: req.userId,
      originalName: originalname,
      storedName: filename,
      storagePath,
      fileSize: size,
      status: 'processing',
    });

    // Kick off extraction & embedding after returning 202 so large PDFs never time out
    setImmediate(() => {
      processDocumentInBackground({
        docId: doc._id,
        userId: req.userId,
        storagePath,
      });
    });

    res.status(202).json({
      document: {
        _id: doc._id,
        originalName: doc.originalName,
        fileSize: doc.fileSize,
        pageCount: doc.pageCount,
        chunkCount: doc.chunkCount,
        status: doc.status,
        errorMessage: doc.errorMessage,
        createdAt: doc.createdAt,
      },
    });
  } catch (err) {
    await safeUnlink(storagePath);
    next(err);
  }
}

export async function listDocuments(req, res, next) {
  try {
    const documents = await Document.find({ userId: req.userId })
      .select('originalName fileSize pageCount chunkCount status errorMessage createdAt')
      .sort({ createdAt: -1 });

    res.json({ documents });
  } catch (err) {
    next(err);
  }
}

export async function getDocumentById(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid document ID' });
    }

    const doc = await Document.findOne({ _id: id, userId: req.userId }).select('+pages');
    if (!doc) {
      return res.status(404).json({ error: 'Document not found' });
    }

    res.json({
      document: {
        _id: doc._id,
        originalName: doc.originalName,
        fileSize: doc.fileSize,
        pageCount: doc.pageCount,
        chunkCount: doc.chunkCount,
        status: doc.status,
        errorMessage: doc.errorMessage,
        pages: doc.pages,
        createdAt: doc.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteDocument(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid document ID' });
    }

    const doc = await Document.findOneAndDelete({ _id: id, userId: req.userId });
    if (!doc) {
      return res.status(404).json({ error: 'Document not found' });
    }

    await Chunk.deleteMany({ documentId: doc._id, userId: req.userId });
    await safeUnlink(doc.storagePath);
    res.json({ message: 'Document and its embeddings deleted successfully' });
  } catch (err) {
    next(err);
  }
}
