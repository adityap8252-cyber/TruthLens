import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../middleware/auth.js';
import { askQuestion, getQueryHistory } from '../controllers/qaController.js';

const router = Router();

const qaLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many questions in a short time. Please wait a moment.' },
});

router.use(requireAuth);

router.post('/ask', qaLimiter, askQuestion);
router.get('/history', getQueryHistory);

export default router;
