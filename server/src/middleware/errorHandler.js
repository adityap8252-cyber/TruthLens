export function errorHandler(err, _req, res, _next) {
  if (err.name === 'MulterError') {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'File exceeds the 10 MB size limit.'
        : err.message || 'File upload error.';
    return res.status(400).json({ error: message });
  }

  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ error: messages[0] || 'Validation error' });
  }

  if (err.code === 11000) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }

  const statusCode = err.statusCode || 500;
  if (statusCode >= 500) {
    console.error(err);
  }

  res.status(statusCode).json({
    error: err.message || 'Internal server error',
  });
}
