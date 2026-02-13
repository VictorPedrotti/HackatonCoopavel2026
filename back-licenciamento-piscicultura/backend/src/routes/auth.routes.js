const express = require('express');
const router = express.Router();
const { register, login, getMe, refreshToken, logout } = require('../controllers/auth.controller');
const { authenticate } = require('../middlewares/auth.middleware');

// Rotas públicas (sem autenticação)
router.post('/register', register);
router.post('/login', login);              // 🔥 NOVO!
router.post('/refresh-token', refreshToken); // 🔥 NOVO!

// Rotas protegidas (requerem autenticação)
// router.get('/me', authenticate, getMe);
// router.post('/logout', authenticate, logout); // 🔥 NOVO!

module.exports = router;