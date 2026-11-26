import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');

const storage = multer.diskStorage({
  destination(req, _file, cb) {
    const userDir = path.join(UPLOADS_ROOT, String(req.userId));
    fs.mkdirSync(userDir, { recursive: true });
    cb(null, userDir);
  },
  filename(_req, _file, cb) {
    cb(null, `${crypto.randomUUID()}.pdf`);
  },
});

function fileFilter(_req, file, cb) {
  const isPdfMime = file.mimetype === 'application/pdf';
  const isPdfExt = path.extname(file.originalname || '').toLowerCase() === '.pdf';

  if (!isPdfMime || !isPdfExt) {
    const err = new Error('Only PDF files (.pdf) are allowed.');
    err.statusCode = 400;
    return cb(err);
  }

  cb(null, true);
}

export const uploadPdfMiddleware = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
}).single('file');
