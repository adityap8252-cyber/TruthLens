import { ComparisonLog } from '../models/ComparisonLog.js';
import { compareDocuments } from '../services/compareService.js';

export async function compare(req, res, next) {
  try {
    const { docIdA, docIdB, focus } = req.body;

    if (!docIdA || !docIdB) {
      return res.status(400).json({ error: 'Both docIdA and docIdB are required.' });
    }

    const focusText = typeof focus === 'string' ? focus.trim() : '';
    const result = await compareDocuments({
      userId: req.userId,
      docIdA,
      docIdB,
      focus: focusText,
    });

    const saved = await ComparisonLog.create({
      userId: req.userId,
      docIdA: result.docA._id,
      docIdB: result.docB._id,
      docAName: result.docA.originalName,
      docBName: result.docB.originalName,
      focus: focusText,
      identical: result.identical,
      summary: result.summary,
      changes: result.changes,
    });

    res.json({
      id: saved._id,
      ...result,
      createdAt: saved.createdAt,
    });
  } catch (err) {
    next(err);
  }
}

export async function getComparisonHistory(req, res, next) {
  try {
    const history = await ComparisonLog.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .limit(20)
      .select('docIdA docIdB docAName docBName focus identical summary changes createdAt');

    res.json({ history });
  } catch (err) {
    next(err);
  }
}
