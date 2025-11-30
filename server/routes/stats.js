const express = require('express');
const router = express.Router();
const statsController = require('../controllers/statsController');
const { isAuthenticated, isManager, isAdmin } = require('../middleware/auth');

// Основная статистика дашборда
router.get('/dashboard', isAuthenticated, isManager, statsController.getDashboardStats);

// Отчет по продажам
router.get('/sales', isAuthenticated, isManager, statsController.getSalesReport);

// Активность пользователей (только для админов)
router.get('/user-activity', isAuthenticated, isAdmin, statsController.getUserActivity);

module.exports = router;