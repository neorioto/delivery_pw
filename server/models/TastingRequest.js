const { query } = require('../config/database');

class TastingRequest {
    static async create(data) {
        const {
            userId,
            menuItemId,
            preferredDate,
            preferredTime,
            comments
        } = data;

        const result = await query(
            `INSERT INTO tasting_requests (
                user_id,
                menu_item_id,
                preferred_date,
                preferred_time,
                comments
            ) VALUES ($1, $2, $3, $4, $5)
            RETURNING *`,
            [userId || null, menuItemId, preferredDate, preferredTime, comments || null]
        );

        return result.rows[0];
    }

    static async getForUser(userId) {
        const result = await query(
            `SELECT tr.*, m.restaurant_name, m.dish_name
             FROM tasting_requests tr
             LEFT JOIN menu_items m ON tr.menu_item_id = m.id
             WHERE tr.user_id = $1
             ORDER BY tr.created_at DESC`,
            [userId]
        );

        return result.rows;
    }

    static async getAll() {
        const result = await query(
            `SELECT tr.*, 
                    m.restaurant_name, 
                    m.dish_name, 
                    u.first_name, 
                    u.last_name, 
                    u.email, 
                    u.phone
             FROM tasting_requests tr
             LEFT JOIN menu_items m ON tr.menu_item_id = m.id
             LEFT JOIN users u ON tr.user_id = u.id
             ORDER BY tr.created_at DESC`
        );

        return result.rows;
    }

    static async updateStatus(requestId, status) {
        const result = await query(
            `UPDATE tasting_requests
             SET status = $1
             WHERE id = $2
             RETURNING *`,
            [status, requestId]
        );

        return result.rows[0] || null;
    }
}

module.exports = TastingRequest;