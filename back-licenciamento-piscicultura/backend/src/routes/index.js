const express = require('express');
const router = express.Router();

const authRoutes = require('./auth.routes');
const produtorRoutes = require('./produtor.routes');

router.use('/auth', authRoutes);
router.use('/produtores', produtorRoutes);

// Rota de health check
router.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'API Piscicultura rodando',
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
