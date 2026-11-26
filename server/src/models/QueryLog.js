import mongoose from 'mongoose';

const citationSchema = new mongoose.Schema(
  {
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true },
    documentName: { type: String, required: true },
    pageNumber: { type: Number, required: true },
    excerpt: { type: String, required: true },
    score: { type: Number, required: true },
  },
  { _id: false }
);

const queryLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    documentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Document' }],
    question: { type: String, required: true, trim: true },
    answer: { type: String, required: true },
    insufficientEvidence: { type: Boolean, default: false },
    citations: { type: [citationSchema], default: [] },
  },
  { timestamps: true }
);

queryLogSchema.index({ userId: 1, createdAt: -1 });

export const QueryLog = mongoose.model('QueryLog', queryLogSchema);
