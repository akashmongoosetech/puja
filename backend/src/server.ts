import 'dotenv/config';
import { createBackendApp } from './app';
import { ENV } from './config/env';

async function startStandaloneBackend() {
  const app = createBackendApp();
  app.listen(ENV.PORT, '0.0.0.0', () => {
    console.log(`Mahakal Seva backend listening on http://localhost:${ENV.PORT}`);
  });
}

startStandaloneBackend().catch((err) => {
  console.error('Backend startup failed:', err);
  process.exit(1);
});
