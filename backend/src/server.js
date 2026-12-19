require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');
const { connectDB } = require('./config/db');
const { createApp } = require('./app');
const { initSocket } = require('./services/notificationService');
const { seedDatabase, ensurePrimaryAdmin } = require('./seed/seedData');

const PORT = Number(process.env.PORT || 5000);

async function startServer() {
  await connectDB();

  // Seed initial demo dataset if the database is empty
  const seedRes = await seedDatabase({ clearExisting: false });
  if (seedRes.seeded) {
    console.log('[MongoDB]', seedRes.message);
  }
  await ensurePrimaryAdmin();

  const app = createApp();
  const server = http.createServer(app);

  const io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : '*',
      credentials: true,
    },
  });

  initSocket(io);

  server.listen(PORT, () => {
    console.log(`[LifeLink API] Listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[Startup Error]', err);
  process.exit(1);
});
