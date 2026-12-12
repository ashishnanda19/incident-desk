require('dotenv').config({ quiet: true });

const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/incident-desk',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  rateLimitPerMinute: Number(process.env.RATE_LIMIT_PER_MINUTE) || 300,
};

config.isProduction = config.env === 'production';
config.isTest = config.env === 'test';

module.exports = config;
