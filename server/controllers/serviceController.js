const CateringRequest = require('../models/CateringRequest');

class ServiceController {
    async createRequest(req, res) {
        try {
            const {
                name,
                phone,
                company,
                eventType,
                guestCount,
                menuPreferences,
                serviceType,
                preferredDate,
                preferredTime,
                comments,
                emergency
            } = req.body;

            if (!name || !phone || !eventType || !guestCount || !serviceType || !preferredDate || !preferredTime) {
                return res.status(400).json({ error: 'Пожалуйста, заполните все обязательные поля' });
            }

            const guests = parseInt(guestCount, 10);
            if (Number.isNaN(guests) || guests < 1 || guests > 2000) {
                return res.status(400).json({ error: 'Количество гостей должно быть от 1 до 2000' });
            }

            const request = await CateringRequest.create({
                userId: req.isAuthenticated() ? req.user.id : null,
                name,
                phone,
                company,
                eventType,
                guestCount: guests,
                menuPreferences,
                serviceType,
                preferredDate,
                preferredTime,
                comments,
                emergency
            });

            res.status(201).json({
                message: 'Заявка успешно отправлена',
                request
            });
        } catch (error) {
            console.error('Ошибка создания заявки на сервис:', error);
            res.status(500).json({ error: 'Не удалось создать заявку' });
        }
    }

    async getAvailability(req, res) {
        try {
            const { date } = req.query;

            if (!date) {
                return res.status(400).json({ error: 'Не указана дата' });
            }

            const availability = await CateringRequest.getAvailability(date);
            res.json(availability);
        } catch (error) {
            console.error('Ошибка получения доступности сервиса:', error);
            res.status(500).json({ error: 'Не удалось получить расписание' });
        }
    }

    async getMyRequests(req, res) {
        try {
            if (!req.isAuthenticated()) {
                return res.status(401).json({ error: 'Необходимо войти в систему' });
            }

            const requests = await CateringRequest.findByUser(req.user.id);
            res.json(requests);
        } catch (error) {
            console.error('Ошибка получения заявок пользователя:', error);
            res.status(500).json({ error: 'Не удалось загрузить заявки' });
        }
    }

    async getAllRequests(req, res) {
        try {
            if (!req.isAuthenticated() || (req.user.role_name !== 'manager' && req.user.role_name !== 'admin')) {
                return res.status(403).json({ error: 'Недостаточно прав' });
            }

            const requests = await CateringRequest.findAll({
                status: req.query.status
            });

            res.json(requests);
        } catch (error) {
            console.error('Ошибка получения всех заявок:', error);
            res.status(500).json({ error: 'Не удалось загрузить заявки' });
        }
    }

    async updateStatus(req, res) {
        try {
            if (!req.isAuthenticated() || (req.user.role_name !== 'manager' && req.user.role_name !== 'admin')) {
                return res.status(403).json({ error: 'Недостаточно прав' });
            }

            const { id } = req.params;
            const { status, comment } = req.body;

            if (!status) {
                return res.status(400).json({ error: 'Статус обязателен' });
            }

            const updated = await CateringRequest.updateStatus(id, status, req.user.id, comment);

            if (!updated) {
                return res.status(404).json({ error: 'Заявка не найдена' });
            }

            res.json({ message: 'Статус обновлён', request: updated });
        } catch (error) {
            console.error('Ошибка обновления статуса заявки:', error);
            res.status(500).json({ error: 'Не удалось обновить статус' });
        }
    }

    async getStats(req, res) {
        try {
            if (!req.isAuthenticated() || (req.user.role_name !== 'manager' && req.user.role_name !== 'admin')) {
                return res.status(403).json({ error: 'Недостаточно прав' });
            }

            const stats = await CateringRequest.getStats();
            res.json(stats);
        } catch (error) {
            console.error('Ошибка получения статистики сервиса:', error);
            res.status(500).json({ error: 'Не удалось получить статистику' });
        }
    }
}

module.exports = new ServiceController();

