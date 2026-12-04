const mongoose = require('mongoose');
const env = require('./env');

let memoryServer = null;

async function connectDB(customUri) {
  const uri = customUri || env.mongoUri;
  mongoose.set('strictQuery', true);

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 3000,
    });
    console.log(`[DB] Connected to MongoDB at ${mongoose.connection.host}`);
    return { mode: 'mongodb', uri };
  } catch (err) {
    if (!env.enableMemoryDbFallback || customUri) {
      console.error('[DB] Failed to connect to MongoDB:', err.message);
      throw err;
    }

    console.warn(
      `[DB] Primary MongoDB unreachable (${err.message}). Starting mongodb-memory-server for development...`
    );
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri);
    console.log(`[DB] Connected to in-memory MongoDB instance (${memUri})`);
    return { mode: 'memory', uri: memUri };
  }
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
