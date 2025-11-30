const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { isAdmin } = require('../middleware/auth');

// Все маршруты требуют прав администратора
router.get('/', isAdmin, userController.getAllUsers);
router.get('/roles', isAdmin, userController.getRoles);
router.get('/:id', isAdmin, userController.getUserById);
router.put('/:id', isAdmin, userController.updateUser);
router.delete('/:id', isAdmin, userController.deleteUser);

module.exports = router;

