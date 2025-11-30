CREATE DATABASE food_delivery;

-- Подключение к базе данных (выполняется отдельно)
-- \c food_delivery

-- Таблица ролей
CREATE TABLE roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    description TEXT
);

-- Таблица пользователей
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    phone VARCHAR(20),
    role_id INTEGER REFERENCES roles(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT true
);

-- Таблица блюд и предложений ресторанов
CREATE TABLE menu_items (
    id SERIAL PRIMARY KEY,
    restaurant_name VARCHAR(150) NOT NULL,
    dish_name VARCHAR(150) NOT NULL,
    category VARCHAR(100),
    cuisine_type VARCHAR(100),
    price DECIMAL(12,2) NOT NULL,
    prep_time_minutes INTEGER,
    calories INTEGER,
    serving_type VARCHAR(50),
    spice_level VARCHAR(50),
    sku VARCHAR(30) UNIQUE,
    ingredients TEXT[],
    description TEXT,
    images TEXT[],
    availability_status VARCHAR(20) DEFAULT 'available',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id)
);

-- Таблица заказов
CREATE TABLE orders (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    menu_item_id INTEGER REFERENCES menu_items(id),
    order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(50) DEFAULT 'pending',
    total_amount DECIMAL(12,2),
    quantity INTEGER DEFAULT 1 CHECK (quantity >= 1 AND quantity <= 50),
    payment_method VARCHAR(50),
    delivery_address TEXT,
    delivery_slot VARCHAR(100),
    comments TEXT,
    customer_name VARCHAR(150),
    customer_phone VARCHAR(20),
    customer_email VARCHAR(150)
);

-- Таблица чатов
CREATE TABLE chats (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255),
    type VARCHAR(20) DEFAULT 'private',
    created_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Таблица участников чата
CREATE TABLE chat_participants (
    id SERIAL PRIMARY KEY,
    chat_id INTEGER REFERENCES chats(id),
    user_id INTEGER REFERENCES users(id),
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(chat_id, user_id)
);

-- Таблица сообщений
CREATE TABLE messages (
    id SERIAL PRIMARY KEY,
    chat_id INTEGER REFERENCES chats(id),
    user_id INTEGER REFERENCES users(id),
    content TEXT NOT NULL,
    message_type VARCHAR(20) DEFAULT 'text',
    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_read BOOLEAN DEFAULT false
);

-- Таблица промо-предложений
CREATE TABLE promo_offers (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    discount_percent DECIMAL(5,2),
    min_order_amount DECIMAL(12,2),
    valid_until DATE,
    special_conditions TEXT,
    is_active BOOLEAN DEFAULT true
);

-- Таблица заявок на промо-предложения
CREATE TABLE promo_applications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    offer_id INTEGER REFERENCES promo_offers(id),
    check_amount DECIMAL(12,2) NOT NULL,
    desired_discount DECIMAL(5,2),
    plan_type VARCHAR(30) DEFAULT 'standard',
    status VARCHAR(20) DEFAULT 'new',
    comments TEXT,
    manager_comment TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Таблица сотрудников
CREATE TABLE staff (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    position VARCHAR(100),
    department VARCHAR(100),
    hire_date DATE,
    photo_url VARCHAR(500)
);

-- Таблица обращений через форму контактов
CREATE TABLE contact_requests (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(20),
    email VARCHAR(255),
    subject VARCHAR(255),
    message TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'new',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Таблица запросов на кейтеринг и корпоративное обслуживание
CREATE TABLE catering_requests (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    company VARCHAR(150),
    event_type VARCHAR(100) NOT NULL,
    guest_count INTEGER NOT NULL CHECK (guest_count BETWEEN 1 AND 2000),
    menu_preferences TEXT,
    service_type VARCHAR(50) NOT NULL,
    preferred_date DATE NOT NULL,
    preferred_time VARCHAR(20) NOT NULL,
    comments TEXT,
    emergency BOOLEAN DEFAULT false,
    status VARCHAR(20) DEFAULT 'new',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Таблица заявок на дегустации блюд
CREATE TABLE tasting_requests (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    menu_item_id INTEGER REFERENCES menu_items(id),
    preferred_date DATE NOT NULL,
    preferred_time VARCHAR(20) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    comments TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Вставка начальных данных
INSERT INTO roles (name, description) VALUES 
('admin', 'Администратор системы'),
('manager', 'Менеджер по работе с ресторанами'),
('client', 'Клиент сервиса доставки');

-- Создание тестового администратора (пароль: admin)
INSERT INTO users (username, email, password_hash, first_name, last_name, role_id) VALUES 
('admin', 'admin@foodexpress.by', '$2a$12$rL1ux.gRWyl2DOE5TRDCeOuWVQYdCtxaMRHN0zCEPVQoeD5yI3TvO', 'Ирина', 'Савицкая', 1);

-- Создание тестового менеджера (пароль: manager)
INSERT INTO users (username, email, password_hash, first_name, last_name, role_id) VALUES 
('manager', 'partner@foodexpress.by', '$2a$12$9ymmsl2TNmfo1oqznYhnY.xhP3ZE2A8PomgauICpSiQBZf9JWZFeC', 'Мария', 'Сидорова', 2);

-- Добавление менеджера в таблицу staff
INSERT INTO staff (user_id, position, department, hire_date) VALUES 
(2, 'Старший менеджер', 'Партнёрство с ресторанами', '2023-01-15');

INSERT INTO promo_offers (name, description, discount_percent, min_order_amount, valid_until, special_conditions) VALUES 
('Счастливый обед', 'Скидка на комбинированные бизнес-ланчи', 15.0, 35.00, '2025-12-31', 'Доступно в будние дни с 11:00 до 15:00'),
('Ночная доставка', 'Снижение стоимости доставки с 22:00 до 06:00', 10.0, 20.00, '2026-01-31', 'Работает только для выбранных ресторанов'),
('Праздничный банкет', 'Дополнительная скидка на крупные заказы', 18.0, 250.00, '2025-05-15', 'Требуется предоплата 30%'),
('Веганский марафон', 'Поддержка здорового питания от партнёрских заведений', 12.0, 25.00, '2025-09-01', 'Только блюда с отметкой Vegan');

-- Добавление тестовых блюд из партнёрских ресторанов (в BYN)
INSERT INTO menu_items (restaurant_name, dish_name, category, cuisine_type, price, prep_time_minutes, calories, serving_type, spice_level, sku, ingredients, description, images) VALUES 
('Avocado Cafe', 'Боул с лососем и киноа', 'Боулы', 'Паназиатская', 24.50, 15, 520, 'Порция 450 г', 'Мягкая', 'BWL-001', '{"лосось","киноа","манго","авокадо"}', 'Сытный боул из киноа с маринованным лососем и пряным соусом', '{"https://via.placeholder.com/400x300/ffb347/000000?text=Salmon+Bowl"}'),
('Veggie&Co', 'Зеленый крем-суп с брокколи', 'Супы', 'Европейская', 14.90, 12, 320, 'Порция 350 мл', 'Неострый', 'SOU-014', '{"брокколи","кешью","миндальное молоко"}', 'Легкий суп-пюре без лактозы', '{"https://via.placeholder.com/400x300/90EE90/000000?text=Broccoli+Soup"}'),
('ПиццаРок', 'Пицца Дьябло', 'Горячее', 'Итальянская', 27.00, 18, 780, '32 см', 'Острая', 'PIZ-007', '{"томатный соус","пепперони","халапеньо"}', 'Острая пицца на тонком тесте', '{"https://via.placeholder.com/400x300/FF4500/FFFFFF?text=Pizza"}'),
('MisoSushi', 'Сет Саппоро', 'Сеты', 'Японская', 42.00, 25, 640, '32 кус.', 'Мягкая', 'SET-112', '{"лосось","тунец","креветка"}', 'Комбинация роллов для компании', '{"https://via.placeholder.com/400x300/87CEEB/000000?text=Sushi"}'),
('StreetWok', 'Пад тай с креветками', 'Горячее', 'Тайская', 21.00, 10, 560, 'Порция 400 г', 'Средне-острая', 'WOK-021', '{"креветки","рисовая лапша","ананас"}', 'Классический пад тай с авторской подачей', '{"https://via.placeholder.com/400x300/F4A460/000000?text=Pad+Thai"}'),
('Mr.Burger', 'Бургер с мраморной говядиной', 'Бургеры', 'Американская', 19.90, 12, 860, 'Порция 350 г', 'Мягкая', 'BRG-004', '{"говядина","чеддер","бекон"}', 'Сочный бургер с фирменным соусом', '{"https://via.placeholder.com/400x300/8B4513/FFFFFF?text=Burger"}'),
('GreenBite', 'Фреш-салат с нутом', 'Салаты', 'Средиземноморская', 16.40, 8, 410, 'Порция 320 г', 'Неострый', 'SLD-033', '{"нут","руккола","цитрусы"}', 'Свежий салат с цитрусовой заправкой', '{"https://via.placeholder.com/400x300/ADFF2F/000000?text=Salad"}'),
('La Pasta', 'Паста Лингвине с трюфелем', 'Горячее', 'Итальянская', 29.00, 14, 690, 'Порция 380 г', 'Мягкая', 'PAS-019', '{"лингвине","трюфель","сливочный соус"}', 'Нежная паста с трюфельным ароматом', '{"https://via.placeholder.com/400x300/FFFACD/000000?text=Pasta"}'),
('BaoLab', 'Бао с уткой', 'Закуски', 'Фьюжн', 17.20, 9, 430, '2 шт.', 'Мягкая', 'BAO-008', '{"утиное филе","огурец","хойсин"}', 'Паровые булочки с пряной уткой', '{"https://via.placeholder.com/400x300/D2B48C/000000?text=Bao"}'),
('SweetCraft', 'Чизкейк с карамелью', 'Десерты', 'Авторская', 13.50, 6, 510, 'Порция 180 г', 'Неострый', 'DES-055', '{"творожный сыр","соленая карамель"}', 'Нежный чизкейк с карамельным топпингом', '{"https://via.placeholder.com/400x300/FFE4E1/000000?text=Cheesecake"}'),
('CoffeeLab', 'Раф Лаванда', 'Напитки', 'Авторская', 8.70, 4, 280, '400 мл', 'Неострый', 'DRK-003', '{"эспрессо","сливки","лаванда"}', 'Ароматный раф для любителей цветочных нот', '{"https://via.placeholder.com/400x300/FFC0CB/000000?text=Lavender+Raf"}'),
('CurryPoint', 'Карри Масала с тофу', 'Горячее', 'Индийская', 22.10, 16, 620, 'Порция 420 г', 'Острая', 'CUR-025', '{"тофу","кокосовое молоко","карри"}', 'Растительное карри с насыщенным соусом', '{"https://via.placeholder.com/400x300/FF8C00/000000?text=Curry"}');

-- Создание индексов для оптимизации
CREATE INDEX idx_menu_items_restaurant_dish ON menu_items(restaurant_name, dish_name);
CREATE INDEX idx_menu_items_price ON menu_items(price);
CREATE INDEX idx_menu_items_status ON menu_items(availability_status);
CREATE INDEX idx_menu_items_category ON menu_items(category);
CREATE INDEX idx_messages_chat_id ON messages(chat_id);
CREATE INDEX idx_messages_sent_at ON messages(sent_at);
CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_users_role_id ON users(role_id);
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_promo_applications_user_id ON promo_applications(user_id);
CREATE INDEX idx_contact_requests_status ON contact_requests(status);
CREATE INDEX idx_catering_requests_status ON catering_requests(status);
CREATE INDEX idx_catering_requests_user_id ON catering_requests(user_id);
CREATE INDEX idx_tasting_requests_user_id ON tasting_requests(user_id);

-- Создание представлений
CREATE VIEW menu_stats AS
SELECT 
    restaurant_name,
    COUNT(*) as total_dishes,
    AVG(price) as avg_price,
    MIN(price) as min_price,
    MAX(price) as max_price
FROM menu_items 
WHERE availability_status = 'available'
GROUP BY restaurant_name;

CREATE VIEW monthly_sales AS
SELECT 
    DATE_TRUNC('month', order_date) as month,
    COUNT(*) as orders_count,
    COALESCE(SUM(total_amount), 0) as revenue
FROM orders 
WHERE status = 'completed'
GROUP BY month;

-- Комментарии к таблицам
COMMENT ON TABLE menu_items IS 'Каталог блюд партнёрских ресторанов';
COMMENT ON TABLE orders IS 'Заказы клиентов на доставку из ресторанов';
COMMENT ON TABLE chats IS 'Чаты между клиентами, администраторами и менеджерами по работе с ресторанами';
COMMENT ON TABLE messages IS 'Сообщения в чатах';
COMMENT ON TABLE promo_offers IS 'Промокампании и скидки сервиса доставки';