const mongoose = require('mongoose');
const config = require('./config');
const createApp = require('./app');

const SHUTDOWN_TIMEOUT_MS = 10_000;

async function start() {
  await mongoose.connect(config.mongoUri);
  console.log('Connected to MongoDB');

  const server = createApp().listen(config.port, () => {
    console.log(`Incident Desk API listening on http://localhost:${config.port} (${config.env})`);
  });

  // Stop accepting new requests, let in-flight ones finish, then close the database connection.
  function shutdown(signal) {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await mongoose.connection.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Failed to start the server:', err.message);
  process.exit(1);
});
