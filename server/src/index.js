import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

const app = createApp();

connectDB().then(() => {
  app.listen(env.port, () => {
    console.log(`TruthLens server listening on port ${env.port}`);
  });
});
