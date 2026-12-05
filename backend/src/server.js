const env = require('./config/env');
const app = require('./app');
const { connectDB } = require('./config/db');

async function start() {
  await connectDB();

  const server = app.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(`[server] CivicFix AI backend running on port ${env.port} (${env.nodeEnv})`);
  });

  // Fail loudly instead of silently hanging on unhandled rejections.
  process.on('unhandledRejection', (err) => {
    // eslint-disable-next-line no-console
    console.error('[fatal] Unhandled rejection:', err);
    server.close(() => process.exit(1));
  });
}

start();
