const { query } = require('../config/database');
const bcrypt = require('bcryptjs');

class UserController {
    async getAllUsers(req, res) {
        try {
            const result = await query(
                `SELECT u.id, u.username, u.email, u.phone, u.first_name, u.last_name, 
                        u.is_active, u.created_at, r.name as role_name, r.id as role_id
                 FROM users u
                 JOIN roles r ON u.role_id = r.id
                 ORDER BY u.created_at DESC`
            );
            res.json(result.rows);
        } catch (error) {
            console.error('Ошибка получения пользователей:', error);
            res.status(500).json({ error: 'Не удалось загрузить пользователей' });
        }
    }

    async getUserById(req, res) {
        try {
            const { id } = req.params;
            const result = await query(
                `SELECT u.id, u.username, u.email, u.phone, u.first_name, u.last_name, 
                        u.is_active, u.created_at, r.name as role_name, r.id as role_id
                 FROM users u
                 JOIN roles r ON u.role_id = r.id
                 WHERE u.id = $1`,
                [id]
            );
            if (result.rows.length === 0) {
                return res.status(404).json({ error: 'Пользователь не найден' });
            }
            res.json(result.rows[0]);
        } catch (error) {
            console.error('Ошибка получения пользователя:', error);
            res.status(500).json({ error: 'Не удалось загрузить пользователя' });
        }
    }

    async updateUser(req, res) {
        try {
            const { id } = req.params;
            const { role_id, is_active, first_name, last_name, email, phone } = req.body;

            // Проверяем, что пользователь существует
            const userCheck = await query('SELECT id FROM users WHERE id = $1', [id]);
            if (userCheck.rows.length === 0) {
                return res.status(404).json({ error: 'Пользователь не найден' });
            }

            // Проверяем, что роль существует
            if (role_id) {
                const roleCheck = await query('SELECT id FROM roles WHERE id = $1', [role_id]);
                if (roleCheck.rows.length === 0) {
                    return res.status(400).json({ error: 'Роль не найдена' });
                }
            }

            // Формируем запрос обновления
            const updates = [];
            const values = [];
            let paramCount = 1;

            if (role_id !== undefined) {
                updates.push(`role_id = $${paramCount++}`);
                values.push(role_id);
            }
            if (is_active !== undefined) {
                updates.push(`is_active = $${paramCount++}`);
                values.push(is_active);
            }
            if (first_name !== undefined) {
                updates.push(`first_name = $${paramCount++}`);
                values.push(first_name);
            }
            if (last_name !== undefined) {
                updates.push(`last_name = $${paramCount++}`);
                values.push(last_name);
            }
            if (email !== undefined) {
                updates.push(`email = $${paramCount++}`);
                values.push(email);
            }
            if (phone !== undefined) {
                updates.push(`phone = $${paramCount++}`);
                values.push(phone);
            }

            if (updates.length === 0) {
                return res.status(400).json({ error: 'Нет данных для обновления' });
            }

            values.push(id);
            const result = await query(
                `UPDATE users 
                 SET ${updates.join(', ')}
                 WHERE id = $${paramCount}
                 RETURNING id, username, email, phone, first_name, last_name, is_active, role_id`,
                values
            );

            // Получаем обновленного пользователя с ролью
            const updatedUser = await query(
                `SELECT u.id, u.username, u.email, u.phone, u.first_name, u.last_name, 
                        u.is_active, u.created_at, r.name as role_name, r.id as role_id
                 FROM users u
                 JOIN roles r ON u.role_id = r.id
                 WHERE u.id = $1`,
                [id]
            );

            res.json({
                message: 'Пользователь обновлен',
                user: updatedUser.rows[0]
            });
        } catch (error) {
            console.error('Ошибка обновления пользователя:', error);
            res.status(500).json({ error: 'Не удалось обновить пользователя' });
        }
    }

    async deleteUser(req, res) {
        try {
            const { id } = req.params;

            // Нельзя удалить самого себя
            if (parseInt(id) === req.user.id) {
                return res.status(400).json({ error: 'Нельзя удалить самого себя' });
            }

            // Проверяем, что пользователь существует
            const userCheck = await query('SELECT id FROM users WHERE id = $1', [id]);
            if (userCheck.rows.length === 0) {
                return res.status(404).json({ error: 'Пользователь не найден' });
            }

            // Деактивируем пользователя вместо удаления
            await query('UPDATE users SET is_active = false WHERE id = $1', [id]);

            res.json({ message: 'Пользователь деактивирован' });
        } catch (error) {
            console.error('Ошибка удаления пользователя:', error);
            res.status(500).json({ error: 'Не удалось удалить пользователя' });
        }
    }

    async getRoles(req, res) {
        try {
            const result = await query('SELECT * FROM roles ORDER BY id');
            res.json(result.rows);
        } catch (error) {
            console.error('Ошибка получения ролей:', error);
            res.status(500).json({ error: 'Не удалось загрузить роли' });
        }
    }
}

module.exports = new UserController();

