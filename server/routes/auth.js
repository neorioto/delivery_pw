const express = require('express');
const passport = require('passport');
const router = express.Router();
const authController = require('../controllers/authController');
const { isAuthenticated } = require('../middleware/auth');

// Регистрация и аутентификация
router.post('/register', authController.register);
router.post('/login', passport.authenticate('local'), authController.login);
router.post('/logout', authController.logout);

// Профиль пользователя
router.get('/user', authController.getCurrentUser);
router.get('/current', authController.getCurrentUser); // Альтернативный маршрут
router.put('/profile', isAuthenticated, authController.updateProfile);

module.exports = router;