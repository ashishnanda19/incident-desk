const { Router } = require('express');
const mongoose = require('mongoose');
const incidentRoutes = require('./incidentRoutes');
const { getStats } = require('../controllers/statsController');

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    uptimeSeconds: Math.round(process.uptime()),
  });
});

router.use('/incidents', incidentRoutes);
router.get('/stats', getStats);

module.exports = router;
