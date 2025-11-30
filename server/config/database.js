const { Pool } = require('pg');

const pool = new Pool({
    user: process.env.DB_USER || 'postgres',
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'food_delivery',
    password: process.env.DB_PASS || 'zxc',
    port: process.env.DB_PORT || 5432,
});

// Тестирование подключения
pool.on('connect', () => {
    console.log('Подключение к PostgreSQL установлено');
});

pool.on('error', (err) => {
    console.error('Ошибка подключения к PostgreSQL:', err);
    if (err.code === '28P01') {
        console.error('Ошибка аутентификации. Проверьте имя пользователя и пароль.');
    } else if (err.code === '3D000') {
        console.error('База данных не существует. Создайте базу данных "food_delivery".');
    } else if (err.message && err.message.includes('роль') && err.message.includes('не существует')) {
        console.error('Роль пользователя не существует. Создайте роль в PostgreSQL:');
        console.error('  CREATE ROLE postgres WITH LOGIN PASSWORD \'zxc\';');
        console.error('  ALTER ROLE postgres CREATEDB;');
    }
});

module.exports = {
    query: (text, params) => pool.query(text, params),
    pool
};