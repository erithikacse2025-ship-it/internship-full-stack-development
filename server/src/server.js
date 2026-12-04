const http = require('http');
const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const app = require('./app');
const { initSocket } = require('./sockets');
const { seedDatabase } = require('./utils/seed');
const { startDeadlineReminderJob, stopDeadlineReminderJob } = require('./utils/deadlineReminderJob');

async function startServer() {
  await connectDB();

  if (env.autoSeedDemo) {
    const seedResult = await seedDatabase({ force: false });
    if (seedResult.seeded) {
      console.log('[Seed] Populated initial demo data:', seedResult);
    }
  }

  const server = http.createServer(app);
  initSocket(server);
  startDeadlineReminderJob();

  server.listen(env.port, () => {
    console.log(`[TeamFlow] Server running in ${env.nodeEnv} mode on http://localhost:${env.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`\n[TeamFlow] Received ${signal}. Shutting down gracefully...`);
    stopDeadlineReminderJob();
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('[TeamFlow] Fatal startup error:', err);
  process.exit(1);
});
