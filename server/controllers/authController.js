const User = require('../models/User');
const { query } = require('../config/database');

class AuthController {
    async register(req, res) {
        try {
            const { username, email, password, firstName, lastName, phone } = req.body;

            // Проверка существующего пользователя
            const existingUser = await User.findByUsername(username);
            if (existingUser) {
                return res.status(400).json({ error: 'Пользователь с таким логином уже существует' });
            }

            const existingEmail = await User.findByEmail(email);
            if (existingEmail) {
                return res.status(400).json({ error: 'Пользователь с таким email уже существует' });
            }

            // Получаем ID роли клиента
            const roleResult = await query('SELECT id FROM roles WHERE name = $1', ['client']);
            if (roleResult.rows.length === 0) {
                return res.status(500).json({ error: 'Роль клиента не найдена' });
            }

            const userData = {
                username,
                email,
                password,
                firstName,
                lastName,
                phone,
                roleId: roleResult.rows[0].id
            };

            const user = await User.create(userData);

            res.status(201).json({ 
                message: 'Пользователь успешно зарегистрирован', 
                user: {
                    id: user.id,
                    username: user.username,
                    email: user.email,
                    first_name: user.first_name,
                    last_name: user.last_name
                }
            });
        } catch (error) {
            console.error('Ошибка регистрации:', error);
            res.status(500).json({ error: 'Внутренняя ошибка сервера при регистрации' });
        }
    }

    async login(req, res) {
        // Эта функция вызывается после успешной аутентификации Passport
        res.json({ 
            message: 'Успешный вход', 
            user: {
                id: req.user.id,
                username: req.user.username,
                first_name: req.user.first_name,
                last_name: req.user.last_name,
                role_name: req.user.role_name
            }
        });
    }

    async logout(req, res) {
        req.logout((err) => {
            if (err) {
                return res.status(500).json({ error: 'Ошибка при выходе' });
            }
            res.json({ message: 'Успешный выход' });
        });
    }

    async getCurrentUser(req, res) {
        if (req.isAuthenticated()) {
            res.json({
                id: req.user.id,
                username: req.user.username,
                first_name: req.user.first_name,
                last_name: req.user.last_name,
                role_name: req.user.role_name,
                email: req.user.email,
                phone: req.user.phone
            });
        } else {
            res.status(401).json({ error: 'Не авторизован' });
        }
    }

    async updateProfile(req, res) {
        try {
            const { first_name, last_name, phone, email } = req.body;
            const userId = req.user.id;

            const updateData = { first_name, last_name, phone };
            if (email && email !== req.user.email) {
                // Проверяем, не занят ли email другим пользователем
                const existingUser = await User.findByEmail(email);
                if (existingUser && existingUser.id !== userId) {
                    return res.status(400).json({ error: 'Этот email уже используется' });
                }
                updateData.email = email;
            }

            const updatedUser = await User.updateProfile(userId, updateData);

            res.json({ 
                message: 'Профиль успешно обновлен', 
                user: updatedUser 
            });
        } catch (error) {
            console.error('Ошибка обновления профиля:', error);
            res.status(500).json({ error: 'Внутренняя ошибка сервера' });
        }
    }
}

module.exports = new AuthController();