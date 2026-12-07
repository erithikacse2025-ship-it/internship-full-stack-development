const path = require('path');
const crypto = require('crypto');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const fallbackDevSecret = crypto.randomBytes(32).toString('hex');
const isVercel = Boolean(process.env.VERCEL);

if (nodeEnv === 'production' && !isVercel && !process.env.JWT_SECRET) {
  throw new Error('FATAL: JWT_SECRET environment variable must be set in production.');
}

const env = {
  nodeEnv,
  isVercel,
  hasJwtSecret: Boolean(process.env.JWT_SECRET),
  hasMongoUri: Boolean(process.env.MONGO_URI),
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/teamflow',
  enableMemoryDbFallback:
    process.env.ENABLE_MEMORY_DB_FALLBACK !== undefined
      ? process.env.ENABLE_MEMORY_DB_FALLBACK === 'true'
      : nodeEnv !== 'production',
  autoSeedDemo:
    process.env.AUTO_SEED_DEMO !== undefined
      ? process.env.AUTO_SEED_DEMO === 'true'
      : nodeEnv === 'development',
  jwtSecret: process.env.JWT_SECRET || fallbackDevSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
};

module.exports = env;
