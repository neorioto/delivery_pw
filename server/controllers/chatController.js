const Chat = require('../models/Chat');
const User = require('../models/User');

class ChatController {
    async getUserChats(req, res) {
        try {
            if (!req.isAuthenticated()) {
                return res.status(401).json({ error: 'Не авторизован' });
            }

            const chats = await Chat.getUserChats(req.user.id);
            res.json(chats);
        } catch (error) {
            console.error('Ошибка получения чатов:', error);
            res.status(500).json({ error: 'Внутренняя ошибка сервера' });
        }
    }

    async createChat(req, res) {
        try {
            if (!req.isAuthenticated()) {
                return res.status(401).json({ error: 'Не авторизован' });
            }

            const { participantIds, name } = req.body;

            if (!Array.isArray(participantIds) || participantIds.length === 0) {
                return res.status(400).json({ error: 'Не выбраны участники чата' });
            }

            const uniqueParticipantIds = [...new Set(
                participantIds
                    .map(id => parseInt(id, 10))
                    .filter(id => Number.isInteger(id) && id !== req.user.id)
            )];

            if (uniqueParticipantIds.length === 0) {
                return res.status(400).json({ error: 'Добавьте хотя бы одного собеседника' });
            }

            const chat = await Chat.create({
                name: name || (uniqueParticipantIds.length > 1 ? 'Групповой чат' : 'Чат с менеджером'),
                type: uniqueParticipantIds.length > 1 ? 'group' : 'private',
                created_by: req.user.id
            });

            await Chat.addParticipant(chat.id, req.user.id);

            for (const participantId of uniqueParticipantIds) {
                await Chat.addParticipant(chat.id, participantId);
            }

            res.status(201).json({ message: 'Чат создан', chat });
        } catch (error) {
            console.error('Ошибка создания чата:', error);
            res.status(500).json({ error: 'Внутренняя ошибка сервера' });
        }
    }

    async getMessages(req, res) {
        try {
            if (!req.isAuthenticated()) {
                return res.status(401).json({ error: 'Не авторизован' });
            }

            const { chatId } = req.params;
            const messages = await Chat.getMessages(chatId);

            // Помечаем сообщения как прочитанные
            await Chat.markAsRead(chatId, req.user.id);

            res.json(messages);
        } catch (error) {
            console.error('Ошибка получения сообщений:', error);
            res.status(500).json({ error: 'Внутренняя ошибка сервера' });
        }
    }

    async getManagers(req, res) {
        try {
            if (!req.isAuthenticated()) {
                return res.status(401).json({ error: 'Не авторизован' });
            }

            const managers = await User.getManagers();
            res.json(managers);
        } catch (error) {
            console.error('Ошибка получения менеджеров:', error);
            res.status(500).json({ error: 'Внутренняя ошибка сервера' });
        }
    }

    async getClients(req, res) {
        try {
            if (!req.isAuthenticated() || (req.user.role_name !== 'manager' && req.user.role_name !== 'admin')) {
                return res.status(403).json({ error: 'Недостаточно прав' });
            }

            const clients = await User.getClients();
            res.json(clients);
        } catch (error) {
            console.error('Ошибка получения клиентов:', error);
            res.status(500).json({ error: 'Внутренняя ошибка сервера' });
        }
    }

    async getChatParticipants(req, res) {
        try {
            if (!req.isAuthenticated()) {
                return res.status(401).json({ error: 'Не авторизован' });
            }

            const { chatId } = req.params;
            const participants = await Chat.getParticipants(chatId);
            res.json(participants);
        } catch (error) {
            console.error('Ошибка получения участников чата:', error);
            res.status(500).json({ error: 'Внутренняя ошибка сервера' });
        }
    }

    async createMenuItemChat(req, res) {
        try {
            if (!req.isAuthenticated()) {
                return res.status(401).json({ error: 'Не авторизован' });
            }

            const { menuItemId } = req.body;
            const managers = await User.getManagers();

            if (managers.length === 0) {
                return res.status(404).json({ error: 'Менеджеры не найдены' });
            }

            // Создаем чат с первым доступным менеджером
            const manager = managers[0];
            const chat = await Chat.create({
                name: `Консультация по блюду`,
                type: 'private',
                created_by: req.user.id
            });

            await Chat.addParticipant(chat.id, req.user.id);
            await Chat.addParticipant(chat.id, manager.id);

            // Создаем первое сообщение с информацией о блюде
            await Chat.createMessage({
                chat_id: chat.id,
                user_id: req.user.id,
                content: `Здравствуйте! Меня интересует консультация по блюду (ID: ${menuItemId}). Пожалуйста, свяжитесь со мной.`
            });

            res.status(201).json({ message: 'Чат создан', chat });
        } catch (error) {
            console.error('Ошибка создания чата по блюду:', error);
            res.status(500).json({ error: 'Внутренняя ошибка сервера' });
        }
    }
}

module.exports = new ChatController();