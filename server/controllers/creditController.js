const Promo = require('../models/Promo');
const { isFiniteNumber } = require('../utils/validation');

class CreditController {
    async getOffers(req, res) {
        try {
            const offers = await Promo.getActiveOffers();
            res.json(offers);
        } catch (error) {
            console.error('Ошибка получения промо-предложений:', error);
            res.status(500).json({ error: 'Не удалось загрузить промо-предложения' });
        }
    }

    async calculate(req, res) {
        try {
            const {
                averageCheck,
                ordersPerWeek,
                planType,
                teamSize,
                includeCatering,
                offerId
            } = req.body;

            if (![averageCheck, ordersPerWeek].every(isFiniteNumber)) {
                return res.status(400).json({ error: 'Переданы некорректные параметры расчёта' });
            }

            const offer = offerId ? await Promo.getOfferById(offerId) : null;

            const result = Promo.estimateSavings({
                averageCheck,
                ordersPerWeek,
                planType,
                teamSize,
                includeCatering,
                offer
            });

            res.json(result);
        } catch (error) {
            console.error('Ошибка расчёта экономии по подписке:', error);
            res.status(500).json({ error: 'Не удалось выполнить расчёт' });
        }
    }

    async apply(req, res) {
        try {
            if (!req.isAuthenticated()) {
                return res.status(401).json({ error: 'Необходимо войти в систему' });
            }

            const { offerId, checkAmount, desiredDiscount, planType, comments } = req.body;

            if (![checkAmount, desiredDiscount].every(isFiniteNumber)) {
                return res.status(400).json({ error: 'Некорректные данные заявки' });
            }

            if (checkAmount <= 0) {
                return res.status(400).json({ error: 'Сумма заказа должна быть положительной' });
            }

            const application = await Promo.createApplication({
                userId: req.user.id,
                offerId,
                checkAmount,
                desiredDiscount,
                planType,
                comments
            });

            res.status(201).json({
                message: 'Запрос успешно создан, менеджер скоро свяжется с вами',
                application
            });
        } catch (error) {
            console.error('Ошибка создания заявки на промо:', error);
            res.status(500).json({ error: 'Не удалось отправить заявку' });
        }
    }

    async getMyApplications(req, res) {
        try {
            if (!req.isAuthenticated()) {
                return res.status(401).json({ error: 'Необходимо войти в систему' });
            }

            const applications = await Promo.getUserApplications(req.user.id);
            res.json(applications);
        } catch (error) {
            console.error('Ошибка получения заявок пользователя:', error);
            res.status(500).json({ error: 'Не удалось загрузить заявки' });
        }
    }

    async getApplications(req, res) {
        try {
            if (!req.isAuthenticated() || (req.user.role_name !== 'manager' && req.user.role_name !== 'admin')) {
                return res.status(403).json({ error: 'Недостаточно прав' });
            }

            const applications = await Promo.getApplications({
                status: req.query.status
            });
            res.json(applications);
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
            const { status, comments } = req.body;

            if (!status) {
                return res.status(400).json({ error: 'Статус обязателен' });
            }

            const updated = await Promo.updateStatus(id, status, req.user.id, comments);

            if (!updated) {
                return res.status(404).json({ error: 'Заявка не найдена' });
            }

            res.json({ message: 'Статус обновлён', application: updated });
        } catch (error) {
            console.error('Ошибка обновления статуса заявки:', error);
            res.status(500).json({ error: 'Не удалось обновить статус' });
        }
    }
}

module.exports = new CreditController();

