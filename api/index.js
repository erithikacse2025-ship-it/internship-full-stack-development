const app = require('../server/src/app');
const { ensureDatabaseReady } = require('../server/src/config/serverlessDb');

module.exports = async (req, res) => {
  if (req.url === '/api/health') {
    return res.status(200).json({
      success: true,
      service: 'TeamFlow API (Vercel)',
      configured: Boolean(process.env.MONGO_URI && process.env.JWT_SECRET),
      timestamp: new Date().toISOString(),
    });
  }

  try {
    await ensureDatabaseReady();
    return app(req, res);
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Server initialization error',
    });
  }
};
