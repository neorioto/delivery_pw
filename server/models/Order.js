const { query } = require('../config/database');

class Order {
    static async create(orderData) {
        const {
            user_id,
            menu_item_id,
            total_amount,
            payment_method,
            delivery_address,
            delivery_slot,
            comments,
            customer_name,
            customer_phone,
            customer_email,
            quantity = 1
        } = orderData;

        const result = await query(
            `INSERT INTO orders (
                user_id,
                menu_item_id,
                total_amount,
                payment_method,
                delivery_address,
                delivery_slot,
                comments,
                customer_name,
                customer_phone,
                customer_email,
                quantity
            ) VALUES (
                $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11
            )
            RETURNING *`,
            [
                user_id,
                menu_item_id,
                total_amount,
                payment_method,
                delivery_address,
                delivery_slot || null,
                comments || null,
                customer_name || null,
                customer_phone || null,
                customer_email || null,
                quantity
            ]
        );

        return result.rows[0];
    }

    static async findByUserId(userId) {
        const result = await query(
            `SELECT o.*, 
                    m.restaurant_name, 
                    m.dish_name, 
                    m.category, 
                    m.cuisine_type, 
                    m.price as menu_price
             FROM orders o
             JOIN menu_items m ON o.menu_item_id = m.id
             WHERE o.user_id = $1
             ORDER BY o.order_date DESC`,
            [userId]
        );

        return result.rows;
    }

    static async findAll(filters = {}) {
        const { status, startDate, endDate } = filters;
        let sql = `SELECT o.*, 
                          m.restaurant_name, 
                          m.dish_name, 
                          m.category, 
                          m.cuisine_type,
                          u.first_name, 
                          u.last_name, 
                          u.email
                   FROM orders o
                   JOIN menu_items m ON o.menu_item_id = m.id
                   JOIN users u ON o.user_id = u.id`;
        const params = [];
        const conditions = [];

        if (status) {
            params.push(status);
            conditions.push(`o.status = $${params.length}`);
        }
        if (startDate) {
            params.push(startDate);
            conditions.push(`o.order_date >= $${params.length}`);
        }
        if (endDate) {
            params.push(endDate);
            conditions.push(`o.order_date <= $${params.length}`);
        }

        if (conditions.length > 0) {
            sql += ' WHERE ' + conditions.join(' AND ');
        }

        sql += ' ORDER BY o.order_date DESC';

        const result = await query(sql, params);
        return result.rows;
    }

    static async updateStatus(orderId, status) {
        const result = await query(
            'UPDATE orders SET status = $1 WHERE id = $2 RETURNING *',
            [status, orderId]
        );
        return result.rows[0] || null;
    }

    static async getStats() {
        const totalOrders = await query('SELECT COUNT(*) FROM orders');
        const completedOrders = await query('SELECT COUNT(*) FROM orders WHERE status = $1', ['completed']);
        const totalRevenue = await query('SELECT COALESCE(SUM(total_amount), 0) as revenue FROM orders WHERE status = $1', ['completed']);
        const avgOrderValue = await query('SELECT COALESCE(AVG(total_amount), 0) as avg_value FROM orders WHERE status = $1', ['completed']);

        const monthlyStats = await query(`
            SELECT DATE_TRUNC('month', order_date) as month, 
                   COUNT(*) as order_count,
                   COALESCE(SUM(total_amount), 0) as revenue
            FROM orders 
            WHERE status = 'completed'
            GROUP BY month 
            ORDER BY month DESC 
            LIMIT 12
        `);

        const popularDishes = await query(`
            SELECT m.restaurant_name, m.dish_name, COUNT(*) as sales_count, AVG(o.total_amount) as avg_price
            FROM orders o
            JOIN menu_items m ON o.menu_item_id = m.id
            WHERE o.status = 'completed'
            GROUP BY m.restaurant_name, m.dish_name
            ORDER BY sales_count DESC
            LIMIT 10
        `);

        return {
            total: parseInt(totalOrders.rows[0].count, 10),
            completed: parseInt(completedOrders.rows[0].count, 10),
            revenue: parseFloat(totalRevenue.rows[0].revenue),
            avgOrderValue: parseFloat(avgOrderValue.rows[0].avg_value),
            monthlyStats: monthlyStats.rows,
            popularDishes: popularDishes.rows
        };
    }
}

module.exports = Order;