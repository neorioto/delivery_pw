const Order = require('../models/Order');
const MenuItem = require('../models/MenuItem');
const { query } = require('../config/database');
const CateringRequest = require('../models/CateringRequest');

class StatsController {
    async getDashboardStats(req, res) {
        try {
            if (!req.isAuthenticated() || (req.user.role_name !== 'manager' && req.user.role_name !== 'admin')) {
                return res.status(403).json({ error: 'Доступ запрещен' });
            }

            const menuStats = await MenuItem.getStats();
            
            const orderStats = await Order.getStats();
            
            // Статистика по статусам заказов
            const orderStatusStats = await query(`
                SELECT 
                    status,
                    COUNT(*) as count
                FROM orders
                GROUP BY status
            `);
            
            // Преобразуем в объект для удобства
            const statusCounts = {
                pending: 0,
                approved: 0,
                completed: 0,
                rejected: 0
            };
            
            orderStatusStats.rows.forEach(row => {
                const status = row.status.toLowerCase();
                if (statusCounts.hasOwnProperty(status)) {
                    statusCounts[status] = parseInt(row.count);
                }
            });
            
            // Статистика пользователей
            const userStats = await query('SELECT COUNT(*) as total_users FROM users WHERE is_active = true');
            const newUsers = await query(`
                SELECT COUNT(*) as new_users 
                FROM users 
                WHERE created_at >= CURRENT_DATE - INTERVAL '30 days' AND is_active = true
            `);

            const popularRestaurants = await query(`
                SELECT m.restaurant_name, COUNT(*) as count 
                FROM orders o
                JOIN menu_items m ON o.menu_item_id = m.id
                WHERE o.status = 'completed'
                GROUP BY m.restaurant_name 
                ORDER BY count DESC 
                LIMIT 5
            `);

            // Ежемесячная статистика
            const monthlyStats = await query(`
                SELECT 
                    DATE_TRUNC('month', order_date) as month,
                    COUNT(*) as orders_count,
                    COALESCE(SUM(total_amount), 0) as revenue,
                    AVG(total_amount) as avg_order_value
                FROM orders 
                WHERE status = 'completed'
                GROUP BY month 
                ORDER BY month DESC 
                LIMIT 12
            `);

            const serviceStats = await CateringRequest.getStats();

            res.json({
                menu: {
                    total: menuStats.total,
                    totalValue: menuStats.totalValue,
                    avgPrice: menuStats.avgPrice
                },
                orders: {
                    total: orderStats.total,
                    completed: orderStats.completed,
                    revenue: orderStats.revenue,
                    avgOrderValue: orderStats.avgOrderValue,
                    statusCounts: statusCounts
                },
                users: {
                    total: parseInt(userStats.rows[0].total_users),
                    new: parseInt(newUsers.rows[0].new_users)
                },
                popularRestaurants: popularRestaurants.rows,
                monthlyStats: monthlyStats.rows,
                popularDishes: orderStats.popularDishes,
                service: serviceStats
            });
        } catch (error) {
            console.error('Ошибка получения статистики:', error);
            res.status(500).json({ error: 'Внутренняя ошибка сервера' });
        }
    }

    async getSalesReport(req, res) {
        try {
            if (!req.isAuthenticated() || (req.user.role_name !== 'manager' && req.user.role_name !== 'admin')) {
                return res.status(403).json({ error: 'Доступ запрещен' });
            }

            const { startDate, endDate } = req.query;

            let sql = `
                SELECT 
                    o.id,
                    o.order_date,
                    o.total_amount,
                    o.status,
                    m.restaurant_name,
                    m.dish_name,
                    u.first_name,
                    u.last_name,
                    u.email
                FROM orders o
                JOIN menu_items m ON o.menu_item_id = m.id
                JOIN users u ON o.user_id = u.id
            `;

            const params = [];
            let conditions = [];
            let paramCount = 0;

            if (startDate) {
                paramCount++;
                conditions.push(`o.order_date >= $${paramCount}`);
                params.push(startDate);
            }
            if (endDate) {
                paramCount++;
                conditions.push(`o.order_date <= $${paramCount}`);
                params.push(endDate);
            }

            if (conditions.length > 0) {
                sql += ' WHERE ' + conditions.join(' AND ');
            }

            sql += ' ORDER BY o.order_date DESC';

            const result = await query(sql, params);

            // Суммарная статистика
            const totalRevenue = result.rows.reduce((sum, order) => sum + parseFloat(order.total_amount), 0);
            const completedOrders = result.rows.filter(order => order.status === 'completed').length;

            res.json({
                orders: result.rows,
                summary: {
                    totalOrders: result.rows.length,
                    completedOrders,
                    totalRevenue,
                    avgOrderValue: totalRevenue / (completedOrders || 1)
                }
            });
        } catch (error) {
            console.error('Ошибка получения отчета о продажах:', error);
            res.status(500).json({ error: 'Внутренняя ошибка сервера' });
        }
    }

    async getUserActivity(req, res) {
        try {
            if (!req.isAuthenticated() || req.user.role_name !== 'admin') {
                return res.status(403).json({ error: 'Доступ запрещен' });
            }

            const userActivity = await query(`
                SELECT 
                    u.username,
                    u.first_name,
                    u.last_name,
                    u.email,
                    r.name as role_name,
                    u.created_at,
                    COUNT(DISTINCT o.id) as orders_count,
                    COUNT(DISTINCT cp.chat_id) as chats_count,
                    MAX(o.order_date) as last_order_date
                FROM users u
                JOIN roles r ON u.role_id = r.id
                LEFT JOIN orders o ON u.id = o.user_id
                LEFT JOIN chat_participants cp ON u.id = cp.user_id
                WHERE u.is_active = true
                GROUP BY u.id, u.username, u.first_name, u.last_name, u.email, r.name, u.created_at
                ORDER BY orders_count DESC, chats_count DESC
            `);

            res.json(userActivity.rows);
        } catch (error) {
            console.error('Ошибка получения активности пользователей:', error);
            res.status(500).json({ error: 'Внутренняя ошибка сервера' });
        }
    }
}

module.exports = new StatsController();