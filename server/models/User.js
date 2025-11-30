const { query } = require('../config/database');
const bcrypt = require('bcryptjs');

class User {
    static async create(userData) {
        const { username, email, password, firstName, lastName, phone, roleId } = userData;
        const passwordHash = await bcrypt.hash(password, 12);
        
        const result = await query(
            `INSERT INTO users (username, email, password_hash, first_name, last_name, phone, role_id) 
             VALUES ($1, $2, $3, $4, $5, $6, $7) 
             RETURNING id, username, email, first_name, last_name, phone, created_at`,
            [username, email, passwordHash, firstName, lastName, phone, roleId]
        );
        
        return result.rows[0];
    }

    static async findByUsername(username) {
        const result = await query(
            `SELECT u.*, r.name as role_name 
             FROM users u 
             JOIN roles r ON u.role_id = r.id 
             WHERE u.username = $1 AND u.is_active = true`,
            [username]
        );
        return result.rows[0];
    }

    static async findById(id) {
        const result = await query(
            `SELECT u.*, r.name as role_name 
             FROM users u 
             JOIN roles r ON u.role_id = r.id 
             WHERE u.id = $1`,
            [id]
        );
        return result.rows[0];
    }

    static async findByEmail(email) {
        const result = await query(
            'SELECT * FROM users WHERE email = $1',
            [email]
        );
        return result.rows[0];
    }

    static async getManagers() {
        const result = await query(
            `SELECT u.id, u.username, u.first_name, u.last_name, u.email, u.phone
             FROM users u
             JOIN roles r ON u.role_id = r.id
             WHERE r.name IN ('manager', 'admin') AND u.is_active = true`
        );
        return result.rows;
    }

    static async getClients() {
        const result = await query(
            `SELECT u.id, u.username, u.first_name, u.last_name, u.email, u.phone
             FROM users u
             JOIN roles r ON u.role_id = r.id
             WHERE r.name = 'client' AND u.is_active = true
             ORDER BY u.created_at DESC`
        );
        return result.rows;
    }

    static async updateProfile(userId, updateData) {
        const { first_name, last_name, phone } = updateData;
        const result = await query(
            `UPDATE users 
             SET first_name = $1, last_name = $2, phone = $3 
             WHERE id = $4 
             RETURNING id, username, first_name, last_name, email, phone`,
            [first_name, last_name, phone, userId]
        );
        return result.rows[0];
    }
}

module.exports = User;