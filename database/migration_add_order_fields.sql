-- Миграция для добавления полей количества порций, окна доставки и дополнительных опций в таблицу orders

ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS quantity INTEGER DEFAULT 1,
ADD COLUMN IF NOT EXISTS delivery_slot VARCHAR(100),
ADD COLUMN IF NOT EXISTS extras TEXT;

-- Комментарии к полям
COMMENT ON COLUMN orders.quantity IS 'Количество порций блюда (от 1 до 50)';
COMMENT ON COLUMN orders.delivery_slot IS 'Окно доставки (например: "12:00-14:00", "18:00-20:00")';
COMMENT ON COLUMN orders.extras IS 'Дополнительные опции в формате JSON массива (express_delivery, cutlery, eco_packaging)';

