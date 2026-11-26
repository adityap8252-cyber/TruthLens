import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import authRoutes from './routes/authRoutes.js';
import docRoutes from './routes/docRoutes.js';
import qaRoutes from './routes/qaRoutes.js';
import compareRoutes from './routes/compareRoutes.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.clientUrl,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', async (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;

    let ollamaReachable = false;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1500);
      const ollamaRes = await fetch(`${env.ollamaBaseUrl}/api/tags`, {
        signal: controller.signal,
      });
      clearTimeout(timeout);
      ollamaReachable = ollamaRes.ok;
    } catch {
      ollamaReachable = false;
    }

    res.json({
      status: dbReady ? 'ok' : 'degraded',
      database: dbReady ? 'connected' : 'disconnected',
      ollama: ollamaReachable ? 'connected' : 'unreachable',
      models: {
        chat: env.ollamaChatModel,
        embed: env.ollamaEmbedModel,
      },
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/documents', docRoutes);
  app.use('/api/qa', qaRoutes);
  app.use('/api/compare', compareRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Route not found' });
  });

  app.use(errorHandler);

  return app;
}
