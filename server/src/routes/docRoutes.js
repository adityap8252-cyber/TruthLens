import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { uploadPdfMiddleware } from '../middleware/upload.js';
import {
  deleteDocument,
  getDocumentById,
  listDocuments,
  uploadDocument,
} from '../controllers/docController.js';

const router = Router();

router.use(requireAuth);

router.post('/upload', uploadPdfMiddleware, uploadDocument);
router.get('/', listDocuments);
router.get('/:id', getDocumentById);
router.delete('/:id', deleteDocument);

export default router;
