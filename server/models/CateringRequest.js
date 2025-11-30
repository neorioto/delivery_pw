const { query } = require('../config/database');

class CateringRequest {
    static async create(requestData) {
        const {
            userId,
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
        } = requestData;

        const result = await query(
            `INSERT INTO catering_requests (
                user_id,
                name,
                phone,
                company,
                event_type,
                guest_count,
                menu_preferences,
                service_type,
                preferred_date,
                preferred_time,
                comments,
                emergency
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            RETURNING *`,
            [
                userId || null,
                name,
                phone,
                company || null,
                eventType,
                guestCount,
                menuPreferences || null,
                serviceType,
                preferredDate,
                preferredTime,
                comments || null,
                emergency || false
            ]
        );

        return result.rows[0];
    }

    static async getAvailability(date) {
        const result = await query(
            `SELECT preferred_time, COUNT(*) AS bookings
             FROM catering_requests
             WHERE preferred_date = $1
             GROUP BY preferred_time`,
            [date]
        );

        return result.rows;
    }

    static async findByUser(userId) {
        const result = await query(
            `SELECT *
             FROM catering_requests
             WHERE user_id = $1
             ORDER BY created_at DESC`,
            [userId]
        );

        return result.rows;
    }

    static async findAll(filters = {}) {
        const { status } = filters;
        const params = [];
        const conditions = [];

        if (status) {
            params.push(status);
            conditions.push(`status = $${params.length}`);
        }

        let sql = `
            SELECT cr.*, u.first_name, u.last_name, u.email
            FROM catering_requests cr
            LEFT JOIN users u ON cr.user_id = u.id
        `;

        if (conditions.length > 0) {
            sql += ` WHERE ${conditions.join(' AND ')}`;
        }

        sql += ' ORDER BY cr.created_at DESC';

        const result = await query(sql, params);
        return result.rows;
    }

    static async updateStatus(requestId, status, managerId, comment) {
        const result = await query(
            `UPDATE catering_requests
             SET status = $1,
                 updated_at = CURRENT_TIMESTAMP,
                 manager_comment = COALESCE($2, manager_comment)
             WHERE id = $3
             RETURNING *`,
            [status, comment || null, requestId]
        );

        if (result.rows.length === 0) {
            return null;
        }

        if (managerId) {
            await query(
                `INSERT INTO messages (chat_id, user_id, content, message_type)
                 SELECT cp.chat_id, $1, $2, 'system'
                 FROM chat_participants cp
                 WHERE cp.user_id = (SELECT user_id FROM catering_requests WHERE id = $3)
                 LIMIT 1`,
                [managerId, `Статус заявки на кейтеринг #${requestId} изменён на ${status}`, requestId]
            ).catch(() => {});
        }

        return result.rows[0];
    }

    static async getStats() {
        const summary = await query(`
            SELECT 
                COUNT(*) FILTER (WHERE status = 'new') AS pending,
                COUNT(*) FILTER (WHERE status = 'scheduled') AS scheduled,
                COUNT(*) FILTER (WHERE status = 'completed') AS completed,
                COUNT(*) FILTER (WHERE emergency) AS emergency_total
            FROM catering_requests
        `);

        const byServiceType = await query(`
            SELECT service_type, COUNT(*) AS count
            FROM catering_requests
            GROUP BY service_type
            ORDER BY count DESC
        `);

        const workload = await query(`
            SELECT preferred_date, COUNT(*) AS requests
            FROM catering_requests
            WHERE preferred_date >= CURRENT_DATE
            GROUP BY preferred_date
            ORDER BY preferred_date
            LIMIT 14
        `);

        return {
            summary: summary.rows[0],
            byServiceType: byServiceType.rows,
            workload: workload.rows
        };
    }
}

module.exports = CateringRequest;

