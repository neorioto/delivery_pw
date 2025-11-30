# Инструкция по настройке базы данных PostgreSQL

## Проблема с ролью 'postgres'

Если вы видите ошибку: `роль "postgres" не существует (не удалось подключиться)`, выполните следующие шаги:

### Вариант 1: Создать роль postgres

1. Откройте командную строку или PowerShell от имени администратора
2. Подключитесь к PostgreSQL как суперпользователь:
   ```bash
   psql -U ваше_имя_пользователя_суперпользователя
   ```
   
   Или если у вас установлен PostgreSQL с пользователем по умолчанию:
   ```bash
   psql postgres
   ```

3. Создайте роль и базу данных:
   ```sql
   CREATE ROLE postgres WITH LOGIN PASSWORD 'zxc';
   ALTER ROLE postgres CREATEDB;
   CREATE DATABASE food_delivery OWNER postgres;
   \q
   ```

4. Инициализируйте схему базы данных:
   ```bash
   psql -U postgres -d food_delivery -f database/schema.sql
   ```

### Вариант 2: Использовать существующего пользователя

Если у вас уже есть пользователь PostgreSQL, обновите файл `server/config/database.js`:

```javascript
const pool = new Pool({
    user: process.env.DB_USER || 'ваш_пользователь',
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'food_delivery',
    password: process.env.DB_PASS || 'ваш_пароль',
    port: process.env.DB_PORT || 5432,
});
```

### Вариант 3: Использовать переменные окружения

Создайте файл `.env` в корне проекта:

```
DB_USER=postgres
DB_HOST=localhost
DB_NAME=food_delivery
DB_PASS=zxc
DB_PORT=5432
```

И установите пакет `dotenv`:
```bash
npm install dotenv
```

Затем добавьте в начало `server/app.js`:
```javascript
require('dotenv').config();
```

## Проверка подключения

После настройки базы данных, запустите сервер:
```bash
npm start
```

Вы должны увидеть сообщение: "Подключение к PostgreSQL установлено"

