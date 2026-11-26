import mongoose from 'mongoose';

const diffChangeSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['added', 'removed'], required: true },
    pageNumber: { type: Number, required: true },
    text: { type: String, required: true },
  },
  { _id: false }
);

const comparisonLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    docIdA: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true },
    docIdB: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true },
    docAName: { type: String, required: true },
    docBName: { type: String, required: true },
    focus: { type: String, default: '' },
    identical: { type: Boolean, default: false },
    summary: { type: String, required: true },
    changes: { type: [diffChangeSchema], default: [] },
  },
  { timestamps: true }
);

comparisonLogSchema.index({ userId: 1, createdAt: -1 });

export const ComparisonLog = mongoose.model('ComparisonLog', comparisonLogSchema);
