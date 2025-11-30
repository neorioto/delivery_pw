const Order = require('../models/Order');
const MenuItem = require('../models/MenuItem');
const { ensureNumber } = require('../utils/validation');

class OrderController {
    async createOrder(req, res) {
        try {
            if (!req.isAuthenticated()) {
                return res.status(401).json({ error: 'Необходимо войти в систему' });
            }

            if (req.user.role_name === 'admin') {
                return res.status(403).json({ error: 'Администратор не может оформлять заказы' });
            }

            const {
                menuItemId,
                paymentMethod,
                deliveryAddress,
                deliverySlot,
                comments,
                customerName,
                customerPhone,
                customerEmail,
                quantity = 1,
                extras = [],
                totalAmount: clientTotalAmount
            } = req.body;

            const parsedMenuItemId = ensureNumber(menuItemId);
            if (!parsedMenuItemId) {
                return res.status(400).json({ error: 'Некорректный идентификатор блюда' });
            }

            const dish = await MenuItem.findById(parsedMenuItemId);
            if (!dish || dish.availability_status !== 'available') {
                return res.status(400).json({ error: 'Блюдо недоступно для заказа' });
            }

            if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
                return res.status(400).json({ error: 'Количество порций должно быть от 1 до 50' });
            }

            let totalAmount;
            if (clientTotalAmount && !Number.isNaN(parseFloat(clientTotalAmount))) {
                totalAmount = parseFloat(clientTotalAmount);
            } else {
                totalAmount = parseFloat(dish.price) * quantity;
                if (Array.isArray(extras)) {
                    extras.forEach(extra => {
                        if (extra === 'express_delivery') totalAmount += 6;
                        if (extra === 'cutlery') totalAmount += 1 * quantity;
                        if (extra === 'eco_packaging') totalAmount += 0.8 * quantity;
                    });
                }
            }
            totalAmount = Math.round(totalAmount * 100) / 100;

            const validationError = this.validateOrderPayload({
                paymentMethod,
                customerName,
                customerPhone,
                customerEmail,
                deliveryAddress,
                deliverySlot
            });
            if (validationError) {
                return res.status(400).json({ error: validationError });
            }

            const order = await Order.create({
                user_id: req.user.id,
                menu_item_id: parsedMenuItemId,
                total_amount: totalAmount,
                payment_method: paymentMethod || 'card',
                delivery_address: deliveryAddress || null,
                delivery_slot: deliverySlot || null,
                comments: comments || null,
                customer_name: customerName,
                customer_phone: customerPhone,
                customer_email: customerEmail,
                quantity
            });

            res.status(201).json({
                message: 'Заказ отправлен ресторану. Мы уточним готовность и подтвердим доставку.',
                order
            });
        } catch (error) {
            console.error('Ошибка создания заказа:', error);
            res.status(500).json({ error: 'Не удалось оформить заказ' });
        }
    }

    async getMyOrders(req, res) {
        try {
            if (!req.isAuthenticated()) {
                return res.status(401).json({ error: 'Необходимо войти в систему' });
            }

            const orders = await Order.findByUserId(req.user.id);
            res.json(orders);
        } catch (error) {
            console.error('Ошибка получения заказов пользователя:', error);
            res.status(500).json({ error: 'Не удалось загрузить заказы' });
        }
    }

    async getOrders(req, res) {
        try {
            if (!req.isAuthenticated() || (req.user.role_name !== 'manager' && req.user.role_name !== 'admin')) {
                return res.status(403).json({ error: 'Недостаточно прав' });
            }

            const orders = await Order.findAll({
                status: req.query.status,
                startDate: req.query.startDate,
                endDate: req.query.endDate
            });

            res.json(orders);
        } catch (error) {
            console.error('Ошибка получения заказов:', error);
            res.status(500).json({ error: 'Не удалось загрузить заказы' });
        }
    }

    async updateOrderStatus(req, res) {
        try {
            if (!req.isAuthenticated() || (req.user.role_name !== 'manager' && req.user.role_name !== 'admin')) {
                return res.status(403).json({ error: 'Недостаточно прав' });
            }

            const { id } = req.params;
            const { status } = req.body;

            if (!status) {
                return res.status(400).json({ error: 'Статус обязателен' });
            }

            const order = await Order.updateStatus(id, status);

            if (!order) {
                return res.status(404).json({ error: 'Заказ не найден' });
            }

            res.json({ message: 'Статус заказа обновлён', order });
        } catch (error) {
            console.error('Ошибка обновления статуса заказа:', error);
            res.status(500).json({ error: 'Не удалось обновить статус' });
        }
    }

    validateOrderPayload({ paymentMethod, customerName, customerPhone, customerEmail, deliveryAddress, deliverySlot }) {
        if (!customerName || customerName.length < 3) {
            return 'Укажите корректные имя и фамилию.';
        }

        const phonePattern = /^\+?375[\s-]?(?:\(?(17|25|29|33|44)\)?)[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}$/;
        if (!customerPhone || !phonePattern.test(customerPhone)) {
            return 'Укажите номер телефона в формате +375 XX XXX-XX-XX.';
        }

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!customerEmail || !emailPattern.test(customerEmail)) {
            return 'Проверьте адрес электронной почты.';
        }

        const allowedMethods = ['cash', 'card', 'apple-pay', 'google-pay', 'corporate'];
        if (paymentMethod && !allowedMethods.includes(paymentMethod)) {
            return 'Некорректный способ оплаты.';
        }

        if (!deliveryAddress || deliveryAddress.length < 10) {
            return 'Укажите полный адрес доставки.';
        }

        if (deliverySlot && deliverySlot.length < 5) {
            return 'Уточните желаемое окно доставки.';
        }

        return null;
    }
}

const controller = new OrderController();

// Привязываем методы к контексту для сохранения this
module.exports = {
    createOrder: controller.createOrder.bind(controller),
    getMyOrders: controller.getMyOrders.bind(controller),
    getOrders: controller.getOrders.bind(controller),
    updateOrderStatus: controller.updateOrderStatus.bind(controller)
};