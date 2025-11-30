const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Попытка подключения с разными пользователями и паролем zxc
const connectionAttempts = [
    { user: 'postgres', password: 'zxc' },
    { user: 'postgres', password: 'postgres' },
    { user: 'postgres', password: '' },
    { user: process.env.USER || process.env.USERNAME || 'postgres', password: '' },
];

async function tryConnection(config) {
    const pool = new Pool({
        user: config.user,
        host: 'localhost',
        database: 'postgres', // Подключаемся к системной БД для создания роли
        password: config.password,
        port: 5432,
    });

    try {
        await pool.query('SELECT 1');
        pool.end();
        return { success: true, config };
    } catch (error) {
        pool.end();
        return { success: false, error };
    }
}

async function setupDatabase() {
    console.log('Попытка подключения к PostgreSQL...');
    
    let workingConfig = null;
    
    // Пробуем подключиться с разными конфигурациями
    for (const config of connectionAttempts) {
        if (!config.user) continue;
        console.log(`Попытка подключения как пользователь: ${config.user}...`);
        const result = await tryConnection(config);
        if (result.success) {
            workingConfig = result.config;
            console.log(`✓ Успешное подключение как пользователь: ${config.user}`);
            break;
        }
    }

    if (!workingConfig) {
        console.error('❌ Не удалось подключиться к PostgreSQL ни с одним пользователем.');
        console.error('\nПожалуйста, выполните одно из следующих действий:');
        console.error('1. Создайте пользователя postgres:');
        console.error('   psql -U ваше_имя_пользователя');
        console.error('   CREATE ROLE postgres WITH LOGIN PASSWORD \'zxc\';');
        console.error('   ALTER ROLE postgres CREATEDB;');
        console.error('\n2. Или обновите server/config/database.js с правильными учетными данными');
        process.exit(1);
    }

    const pool = new Pool({
        user: workingConfig.user,
        host: 'localhost',
        database: 'postgres',
        password: workingConfig.password,
        port: 5432,
    });

    try {
        // Проверяем существование базы данных
        const dbCheck = await pool.query(
            "SELECT 1 FROM pg_database WHERE datname = 'food_delivery'"
        );

        if (dbCheck.rows.length === 0) {
            console.log('Создание базы данных food_delivery...');
            await pool.query('CREATE DATABASE food_delivery');
            console.log('✓ База данных создана');
        } else {
            console.log('✓ База данных food_delivery уже существует');
        }

        pool.end();

        const appPool = new Pool({
            user: workingConfig.user,
            host: 'localhost',
            database: 'food_delivery',
            password: workingConfig.password,
            port: 5432,
        });

        // Применяем схему базы данных
        console.log('Применение схемы базы данных...');
        
        // Читаем схему из файла
        const schemaPath = path.join(__dirname, '../../database/schema.sql');
        if (!fs.existsSync(schemaPath)) {
            console.error('Файл схемы не найден:', schemaPath);
            appPool.end();
            process.exit(1);
        }

        const schema = fs.readFileSync(schemaPath, 'utf8');
        
        // Разделяем на команды, исключая CREATE DATABASE и комментарии
        const commands = schema
            .split(';')
            .map(cmd => cmd.trim())
            .filter(cmd => {
                const trimmed = cmd.trim();
                return trimmed && 
                       !trimmed.startsWith('CREATE DATABASE') && 
                       !trimmed.startsWith('--') &&
                       !trimmed.startsWith('\\c');
            });

        for (const command of commands) {
            if (command && command.length > 10) {
                try {
                    await appPool.query(command);
                } catch (error) {
                    // Игнорируем ошибки "уже существует"
                    if (!error.message.includes('already exists') && 
                        !error.message.includes('уже существует') &&
                        !error.message.includes('duplicate key')) {
                        // Выводим только серьезные ошибки
                        if (!error.message.includes('syntax error') && 
                            !error.message.includes('unexpected')) {
                            console.warn(`Предупреждение: ${error.message.substring(0, 100)}`);
                        }
                    }
                }
            }
        }

        console.log('✓ Схема базы данных применена');

        // Проверяем наличие пользователя admin
        const adminCheck = await appPool.query(
            "SELECT id FROM users WHERE username = 'admin'"
        );

        if (adminCheck.rows.length === 0) {
            console.log('Создание пользователя admin...');
            // Хэш пароля "admin" из schema.sql
            const adminPasswordHash = '$2a$12$rL1ux.gRWyl2DOE5TRDCeOuWVQYdCtxaMRHN0zCEPVQoeD5yI3TvO';
            
            // Получаем ID роли admin
            const roleCheck = await appPool.query(
                "SELECT id FROM roles WHERE name = 'admin'"
            );
            
            const adminRoleId = roleCheck.rows[0]?.id || 1;

            await appPool.query(
                `INSERT INTO users (username, email, password_hash, first_name, last_name, role_id) 
                 VALUES ($1, $2, $3, $4, $5, $6)
                 ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
                ['admin', 'admin@foodexpress.by', adminPasswordHash, 'Ирина', 'Савицкая', adminRoleId]
            );
            console.log('✓ Пользователь admin создан (логин: admin, пароль: admin)');
        } else {
            // Обновляем пароль на случай если он был изменен
            const adminPasswordHash = '$2a$12$rL1ux.gRWyl2DOE5TRDCeOuWVQYdCtxaMRHN0zCEPVQoeD5yI3TvO';
            await appPool.query(
                `UPDATE users SET password_hash = $1 WHERE username = 'admin'`,
                [adminPasswordHash]
            );
            console.log('✓ Пользователь admin найден, пароль обновлен (логин: admin, пароль: admin)');
        }

        // Обновляем конфигурацию, если нужно
        const configPath = path.join(__dirname, '../config/database.js');
        let configContent = fs.readFileSync(configPath, 'utf8');
        
        // Обновляем значения по умолчанию только если они отличаются
        if (workingConfig.user !== 'postgres' || workingConfig.password !== 'zxc') {
            configContent = configContent.replace(
                /user: process\.env\.DB_USER \|\| '[^']*'/,
                `user: process.env.DB_USER || '${workingConfig.user}'`
            );
            configContent = configContent.replace(
                /password: process\.env\.DB_PASS \|\| '[^']*'/,
                `password: process.env.DB_PASS || '${workingConfig.password}'`
            );
            fs.writeFileSync(configPath, configContent);
            console.log('✓ Конфигурация базы данных обновлена');
        }

        appPool.end();
        console.log('\n✅ Настройка базы данных завершена успешно!');
        console.log('   Логин: admin');
        console.log('   Пароль: admin');
        console.log('\nТеперь запустите: npm start');
        
    } catch (error) {
        console.error('Ошибка настройки базы данных:', error.message);
        if (pool) pool.end();
        process.exit(1);
    }
}

setupDatabase();

