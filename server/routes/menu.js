const express = require('express');
const router = express.Router();
const menuController = require('../controllers/menuController');
const { isAuthenticated, isManager } = require('../middleware/auth');

// Публичные маршруты
router.get('/', menuController.getMenu);
router.get('/restaurants', menuController.getRestaurants);
router.get('/stats', isAuthenticated, isManager, menuController.getMenuStats);
router.get('/:id', menuController.getMenuItemById);

// Защищенные маршруты (только для менеджеров и админов)
router.post('/', isAuthenticated, isManager, menuController.createMenuItem);
router.put('/:id', isAuthenticated, isManager, menuController.updateMenuItem);
router.delete('/:id', isAuthenticated, isManager, menuController.deleteMenuItem);

module.exports = router;