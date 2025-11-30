const { query } = require('../config/database');

class ContactRequest {
    static async create(requestData) {
        const { userId, name, phone, email, subject, message } = requestData;

        const result = await query(
            `INSERT INTO contact_requests (user_id, name, phone, email, subject, message)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING *`,
            [userId || null, name, phone || null, email || null, subject || null, message]
        );

        return result.rows[0];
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
            SELECT cr.*, u.first_name, u.last_name, u.email AS user_email
            FROM contact_requests cr
            LEFT JOIN users u ON cr.user_id = u.id
        `;

        if (conditions.length > 0) {
            sql += ` WHERE ${conditions.join(' AND ')}`;
        }

        sql += ' ORDER BY cr.created_at DESC';

        const result = await query(sql, params);
        return result.rows;
    }

    static async updateStatus(requestId, status) {
        const result = await query(
            `UPDATE contact_requests
             SET status = $1
             WHERE id = $2
             RETURNING *`,
            [status, requestId]
        );

        return result.rows[0] || null;
    }
}

module.exports = ContactRequest;

