import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../middleware/auth.js';
import { compare, getComparisonHistory } from '../controllers/compareController.js';

const router = Router();

const compareLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many comparison requests. Please wait a moment.' },
});

router.use(requireAuth);
router.post('/', compareLimiter, compare);
router.get('/history', getComparisonHistory);

export default router;
