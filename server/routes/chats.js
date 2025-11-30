const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const { isAuthenticated, isManager } = require('../middleware/auth');

// Все маршруты чатов требуют аутентификации
router.get('/', isAuthenticated, chatController.getUserChats);
router.post('/', isAuthenticated, chatController.createChat);
router.get('/managers', isAuthenticated, chatController.getManagers);
router.get('/clients', isAuthenticated, isManager, chatController.getClients);
router.post('/menu-item-chat', isAuthenticated, chatController.createMenuItemChat);
router.get('/:chatId/messages', isAuthenticated, chatController.getMessages);
router.get('/:chatId/participants', isAuthenticated, chatController.getChatParticipants);

module.exports = router;