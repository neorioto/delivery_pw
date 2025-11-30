const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { isAuthenticated, isManager } = require('../middleware/auth');

router.post('/', isAuthenticated, orderController.createOrder);
router.get('/me', isAuthenticated, orderController.getMyOrders);
router.get('/', isAuthenticated, isManager, orderController.getOrders);
router.patch('/:id/status', isAuthenticated, isManager, orderController.updateOrderStatus);

module.exports = router;

