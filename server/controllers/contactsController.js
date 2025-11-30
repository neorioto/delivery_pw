const Staff = require('../models/Staff');
const ContactRequest = require('../models/ContactRequest');
const TastingRequest = require('../models/TastingRequest');
const MenuItem = require('../models/MenuItem');
const { ensureNumber } = require('../utils/validation');

class ContactsController {
    async getStaff(req, res) {
        try {
            const staff = await Staff.getStaffList();
            res.json(staff);
        } catch (error) {
            console.error('Ошибка получения сотрудников:', error);
            res.status(500).json({ error: 'Не удалось загрузить информацию о персонале' });
        }
    }

    async getInfo(req, res) {
        try {
            const departments = await Staff.getDepartmentsSummary();
            res.json({
                address: 'г. Минск, ул. Зыбицкая, 9 (кампус FoodExpress)',
                phone: '+375 (44) 888-22-11',
                email: 'support@foodexpress.by',
                workingHours: {
                    weekdays: '08:00-23:00',
                    weekend: '09:00-01:00'
                },
                departments,
                social: {
                    vk: 'https://vk.com/foodexpress',
                    instagram: 'https://www.instagram.com/foodexpress.by',
                    telegram: 'https://t.me/foodexpress_by',
                    youtube: 'https://www.youtube.com/@foodexpress',
                    whatsapp: 'https://wa.me/375448882211'
                }
            });
        } catch (error) {
            console.error('Ошибка получения общей информации:', error);
            res.status(500).json({ error: 'Не удалось получить информацию' });
        }
    }

    async submitRequest(req, res) {
        try {
            const { name, phone, email, subject, message } = req.body;

            if (!name || !message) {
                return res.status(400).json({ error: 'Имя и сообщение обязательны' });
            }

            const request = await ContactRequest.create({
                userId: req.isAuthenticated() ? req.user.id : null,
                name,
                phone,
                email,
                subject,
                message
            });

            res.status(201).json({
                message: 'Сообщение успешно отправлено',
                request
            });
        } catch (error) {
            console.error('Ошибка отправки сообщения:', error);
            res.status(500).json({ error: 'Не удалось отправить сообщение' });
        }
    }

    async getRequests(req, res) {
        try {
            if (!req.isAuthenticated() || (req.user.role_name !== 'manager' && req.user.role_name !== 'admin')) {
                return res.status(403).json({ error: 'Недостаточно прав' });
            }

            const requests = await ContactRequest.findAll({
                status: req.query.status
            });

            res.json(requests);
        } catch (error) {
            console.error('Ошибка получения обращений:', error);
            res.status(500).json({ error: 'Не удалось получить обращения' });
        }
    }

    async updateRequestStatus(req, res) {
        try {
            if (!req.isAuthenticated() || (req.user.role_name !== 'manager' && req.user.role_name !== 'admin')) {
                return res.status(403).json({ error: 'Недостаточно прав' });
            }

            const { id } = req.params;
            const { status } = req.body;

            if (!status) {
                return res.status(400).json({ error: 'Статус обязателен' });
            }

            const updated = await ContactRequest.updateStatus(id, status);

            if (!updated) {
                return res.status(404).json({ error: 'Обращение не найдено' });
            }

            res.json({ message: 'Статус обновлён', request: updated });
        } catch (error) {
            console.error('Ошибка обновления статуса обращения:', error);
            res.status(500).json({ error: 'Не удалось обновить статус' });
        }
    }

    async createTasting(req, res) {
        try {
            if (!req.isAuthenticated()) {
                return res.status(401).json({ error: 'Необходимо войти в систему' });
            }

            const { menuItemId, preferredDate, preferredTime, comments } = req.body;

            if (!menuItemId || !preferredDate || !preferredTime) {
                return res.status(400).json({ error: 'Заполните все обязательные поля' });
            }

            let parsedMenuItemId = ensureNumber(menuItemId);

            if (!parsedMenuItemId) {
                const dishes = await MenuItem.searchByName(menuItemId);
                if (dishes && dishes.length > 0) {
                    parsedMenuItemId = dishes[0].id;
                } else {
                    return res.status(400).json({ error: 'Блюдо не найдено. Укажите корректное название или ID.' });
                }
            } else {
                const dish = await MenuItem.findById(parsedMenuItemId);
                if (!dish) {
                    return res.status(400).json({ error: 'Блюдо с указанным ID не найдено.' });
                }
            }

            const request = await TastingRequest.create({
                userId: req.user.id,
                menuItemId: parsedMenuItemId,
                preferredDate,
                preferredTime,
                comments
            });

            res.status(201).json({
                message: 'Запрос на дегустацию отправлен ресторану',
                request
            });
        } catch (error) {
            console.error('Ошибка создания заявки на дегустацию:', error);
            res.status(500).json({ error: 'Не удалось отправить заявку на дегустацию' });
        }
    }

    async getTastingRequests(req, res) {
        try {
            if (!req.isAuthenticated()) {
                return res.status(401).json({ error: 'Необходимо войти в систему' });
            }

            const isManager = req.user.role_name === 'manager' || req.user.role_name === 'admin';

            const requests = isManager
                ? await TastingRequest.getAll()
                : await TastingRequest.getForUser(req.user.id);

            res.json(requests);
        } catch (error) {
            console.error('Ошибка получения заявок на дегустацию:', error);
            res.status(500).json({ error: 'Не удалось загрузить заявки' });
        }
    }

    async getMyTastings(req, res) {
        try {
            if (!req.isAuthenticated()) {
                return res.status(401).json({ error: 'Необходимо войти в систему' });
            }

            const requests = await TastingRequest.getForUser(req.user.id);
            res.json(requests);
        } catch (error) {
            console.error('Ошибка получения заявок на дегустацию:', error);
            res.status(500).json({ error: 'Не удалось загрузить заявки' });
        }
    }

    async updateTastingStatus(req, res) {
        try {
            if (!req.isAuthenticated() || (req.user.role_name !== 'manager' && req.user.role_name !== 'admin')) {
                return res.status(403).json({ error: 'Недостаточно прав' });
            }

            const { id } = req.params;
            const { status } = req.body;

            if (!status) {
                return res.status(400).json({ error: 'Статус обязателен' });
            }

            const updated = await TastingRequest.updateStatus(id, status);

            if (!updated) {
                return res.status(404).json({ error: 'Заявка не найдена' });
            }

            res.json({ message: 'Статус обновлён', request: updated });
        } catch (error) {
            console.error('Ошибка обновления статуса дегустации:', error);
            res.status(500).json({ error: 'Не удалось обновить статус заявки' });
        }
    }
}

module.exports = new ContactsController();

