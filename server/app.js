const express = require('express');
const path = require('path');
const session = require('express-session');
const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcryptjs');
const { pool } = require('./config/database');
const http = require('http');
const socketIo = require('socket.io');
const bodyParser = require('body-parser');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
    secret: 'food-delivery-secret-key-2025',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false,
        maxAge: 24 * 60 * 60 * 1000,
        httpOnly: true
    }
}));

app.use(passport.initialize());
app.use(passport.session());

// Passport configuration
passport.use(new LocalStrategy(
    async (username, password, done) => {
        try {
            const result = await pool.query(
                `SELECT u.*, r.name as role_name 
                 FROM users u 
                 JOIN roles r ON u.role_id = r.id 
                 WHERE u.username = $1 AND u.is_active = true`,
                [username]
            );

            if (result.rows.length === 0) {
                return done(null, false, { message: 'Пользователь не найден' });
            }

            const user = result.rows[0];
            const isValidPassword = await bcrypt.compare(password, user.password_hash);

            if (!isValidPassword) {
                return done(null, false, { message: 'Неверный пароль' });
            }

            return done(null, user);
        } catch (error) {
            return done(error);
        }
    }
));

passport.serializeUser((user, done) => {
    done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
    try {
        const result = await pool.query(
            `SELECT u.*, r.name as role_name 
             FROM users u 
             JOIN roles r ON u.role_id = r.id 
             WHERE u.id = $1`,
            [id]
        );
        done(null, result.rows[0]);
    } catch (error) {
        done(error);
    }
});

// Маршруты для страниц
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/catalog', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'catalog.html'));
});

app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.get('/register', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'register.html'));
});

app.get('/chat', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'chat.html'));
});

app.get('/stats', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'stats.html'));
});

app.get('/credit', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'credit.html'));
});

app.get('/contacts', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'contacts.html'));
});

app.get('/service', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'service.html'));
});

app.get('/requests', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'requests.html'));
});

app.get('/terms', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'terms.html'));
});

app.get('/privacy', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'privacy.html'));
});

app.get('/news', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'news.html'));
});

app.get('/profile', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'profile.html'));
});

app.get('/users', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'users.html'));
});

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/menu', require('./routes/menu'));
app.use('/api/chats', require('./routes/chats'));
app.use('/api/stats', require('./routes/stats'));
app.use('/api/credit', require('./routes/credit'));
app.use('/api/contacts', require('./routes/contacts'));
app.use('/api/service', require('./routes/service'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/users', require('./routes/users'));

// Socket.io для реального времени
io.on('connection', (socket) => {
    console.log('Пользователь подключен:', socket.id);

    socket.on('register-user', (userId) => {
        if (!userId) return;
        socket.data.userId = userId;
        socket.join(`user:${userId}`);
    });

    socket.on('join-chat', (chatId) => {
        socket.join(chatId);
        console.log(`Пользователь ${socket.id} присоединился к чату ${chatId}`);
    });

    socket.on('send-message', async (data) => {
        try {
            const result = await pool.query(
                'INSERT INTO messages (chat_id, user_id, content) VALUES ($1, $2, $3) RETURNING *',
                [data.chatId, data.userId, data.content]
            );

            const message = result.rows[0];
            const userResult = await pool.query(
                'SELECT username, first_name, last_name FROM users WHERE id = $1',
                [data.userId]
            );

            message.user = userResult.rows[0];

            // Пометить как прочитанное, если отправитель - менеджер
            if (data.isManager) {
                await pool.query(
                    'UPDATE messages SET is_read = true WHERE chat_id = $1 AND user_id != $2',
                    [data.chatId, data.userId]
                );
            }

            io.to(data.chatId).emit('new-message', message);

            // Отправить уведомление участникам чата
            const participants = await pool.query(
                'SELECT user_id FROM chat_participants WHERE chat_id = $1 AND user_id != $2',
                [data.chatId, data.userId]
            );

            participants.rows.forEach(participant => {
                if (participant.user_id !== data.userId) {
                    io.to(`user:${participant.user_id}`).emit('notification', {
                        type: 'new_message',
                        chatId: data.chatId,
                        message: `Новое сообщение в чате`
                    });
                }
            });

        } catch (error) {
            console.error('Ошибка отправки сообщения:', error);
            socket.emit('error', { message: 'Ошибка отправки сообщения' });
        }
    });

    socket.on('typing-start', (data) => {
        socket.to(data.chatId).emit('user-typing', {
            userId: data.userId,
            userName: data.userName
        });
    });

    socket.on('typing-stop', (data) => {
        socket.to(data.chatId).emit('user-stop-typing', {
            userId: data.userId
        });
    });

    socket.on('disconnect', () => {
        console.log('Пользователь отключен:', socket.id);
    });
});

// Обработка ошибок
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});

// 404 обработчик
app.use((req, res) => {
    res.status(404).sendFile(path.join(__dirname, 'public', '404.html'));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Сервер запущен на порту ${PORT}`);
    console.log(`Откройте http://localhost:${PORT} в браузере`);
}).on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.error(`\n❌ Порт ${PORT} уже занят!`);
        console.error('Возможные решения:');
        console.error(`1. Остановите процесс на порту ${PORT}:`);
        console.error(`   netstat -ano | findstr :${PORT}`);
        console.error(`   taskkill /F /PID <номер_процесса>`);
        console.error('2. Или используйте другой порт:');
        console.error(`   set PORT=3001 && npm start`);
        process.exit(1);
    } else {
        throw err;
    }
});