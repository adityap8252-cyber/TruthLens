import { QueryLog } from '../models/QueryLog.js';
import { answerQuestion } from '../services/ragService.js';

export async function askQuestion(req, res, next) {
  try {
    const { question, documentIds } = req.body;

    if (!question || typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({ error: 'Please enter a question.' });
    }

    if (!Array.isArray(documentIds) || documentIds.length === 0) {
      return res.status(400).json({ error: 'Select at least one document.' });
    }

    const trimmedQuestion = question.trim();
    const result = await answerQuestion({
      userId: req.userId,
      question: trimmedQuestion,
      documentIds,
    });

    const log = await QueryLog.create({
      userId: req.userId,
      documentIds,
      question: trimmedQuestion,
      answer: result.answer,
      insufficientEvidence: result.insufficientEvidence,
      citations: result.citations,
    });

    res.json({
      id: log._id,
      question: log.question,
      answer: result.answer,
      insufficientEvidence: result.insufficientEvidence,
      citations: result.citations,
      createdAt: log.createdAt,
    });
  } catch (err) {
    next(err);
  }
}

export async function getQueryHistory(req, res, next) {
  try {
    const history = await QueryLog.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .limit(20)
      .select('question answer insufficientEvidence citations createdAt');

    res.json({ history });
  } catch (err) {
    next(err);
  }
}
