const mongoose = require('mongoose');
const { seedDatabase } = require('../utils/seed');

let connectionPromise = null;
let seededOnce = false;

async function ensureDatabaseReady() {
  if (!process.env.MONGO_URI) {
    const err = new Error(
      'MONGO_URI environment variable is not set in Vercel Project Settings.'
    );
    err.statusCode = 503;
    throw err;
  }

  if (!process.env.JWT_SECRET) {
    const err = new Error(
      'JWT_SECRET environment variable is not set in Vercel Project Settings.'
    );
    err.statusCode = 503;
    throw err;
  }

  if (mongoose.connection.readyState !== 1) {
    if (!connectionPromise) {
      mongoose.set('strictQuery', true);
      connectionPromise = mongoose
        .connect(process.env.MONGO_URI, {
          serverSelectionTimeoutMS: 8000,
        })
        .catch((err) => {
          connectionPromise = null;
          throw err;
        });
    }
    await connectionPromise;
  }

  if (!seededOnce && process.env.AUTO_SEED_DEMO === 'true') {
    await seedDatabase({ force: false });
    seededOnce = true;
  }
}

module.exports = { ensureDatabaseReady };
