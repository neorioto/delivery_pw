-- Добавление популярных блюд FoodExpress в таблицу menu_items
-- Цены в BYN, вес и калории ориентировочные

INSERT INTO menu_items (
    restaurant_name,
    dish_name,
    category,
    cuisine_type,
    price,
    prep_time_minutes,
    calories,
    serving_type,
    spice_level,
    sku,
    ingredients,
    description,
    images,
    availability_status,
    created_by
) VALUES
-- боулы и полезные блюда
('Avocado Cafe', 'Боул с лососем и киноа', 'Боулы', 'Паназиатская', 24.50, 15, 540, 'Индивидуальная порция', 'mild', 'BOWL-AVO-001',
 ARRAY['лосось', 'киноа', 'манго', 'свекольный хумус', 'соус юдзу'],
 'Тёплый боул с маринованным лососем, киноа и свежими овощами. Подаётся с авторским соусом юдзу.',
 ARRAY['https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=900&auto=format&fit=crop'], 'available', NULL),
('Green City', 'Тайский боул с тофу', 'Боулы', 'Тайская', 18.90, 12, 480, 'Индивидуальная порция', 'medium', 'BOWL-GRN-102',
 ARRAY['тофу', 'рис жасмин', 'салат манго', 'кинза', 'соус арахисовый'],
 'Острый растительный боул c тофу и арахисовым соусом, идеально подходит для обеда.',
 ARRAY['https://images.unsplash.com/photo-1464349153735-7db50ed83c84?w=900&auto=format&fit=crop'], 'available', NULL),

-- горячие блюда
('Sakura Street', 'Рамен с уткой и мисо', 'Супы', 'Японская', 21.00, 20, 650, 'Горячее блюдо', 'medium', 'RAMEN-SKR-07',
 ARRAY['утка конфит', 'лапша рамен', 'яйцо су-вид', 'пак-чой'],
 'Насыщенный мисо-рамен с уткой конфи и домашним соусом таре.',
 ARRAY['https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=900&auto=format&fit=crop'], 'available', NULL),
('La Provincia', 'Ризотто с грибами и трюфельным маслом', 'Горячее', 'Итальянская', 27.90, 18, 610, 'Индивидуальная порция', 'mild', 'RIS-ITA-12',
 ARRAY['арборио', 'белые грибы', 'пармезан', 'трюфельное масло'],
 'Кремовое ризотто с белыми грибами, подается с тёртым пармезаном и трюфельным маслом.',
 ARRAY['https://images.unsplash.com/photo-1473093295043-cdd812d0e601?w=900&auto=format&fit=crop'], 'available', NULL),

-- стритфуд и пицца
('Pizza Fino', 'Пицца Дьябло 30 см', 'Пицца', 'Итальянская', 22.40, 14, 720, 'На компанию', 'hot', 'PIZ-DIA-30',
 ARRAY['томатный соус', 'моцарелла', 'салями', 'халапеньо', 'чили-мёд'],
 'Тонкая пицца с салами, острым перцем и фирменным мёдом с чили.',
 ARRAY['https://images.unsplash.com/photo-1548365328-9f5471126523?w=900&auto=format&fit=crop'], 'available', NULL),
('Street Wok', 'Бао с курицей терияки', 'Стритфуд', 'Азиатская', 11.50, 10, 380, 'Индивидуальная порция', 'mild', 'BAO-STR-04',
 ARRAY['пшеничная булочка', 'курица терияки', 'сливочный соус', 'кинза'],
 'Пышный бао-бургер с курицей в соусе терияки и свежими овощами.',
 ARRAY['https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=900&auto=format&fit=crop'], 'available', NULL),

-- десерты и напитки
('Sweet Craft', 'Чизкейк матча', 'Десерты', 'Авторская', 12.00, 8, 420, 'Индивидуальная порция', 'mild', 'DES-SWC-09',
 ARRAY['сыр креметте', 'матча', 'миндальное печенье', 'ягоды'],
 'Яркий чизкейк с порошком матча и малиновым соусом.',
 ARRAY['https://images.unsplash.com/photo-1505253758473-96b7015fcd40?w=900&auto=format&fit=crop'], 'available', NULL),
('Beanery', 'Фраппе карамельное 400 мл', 'Напитки', 'Кофейная карта', 7.20, 5, 250, 'Напиток', 'none', 'DRK-BEAN-15',
 ARRAY['эспрессо', 'овсяное молоко', 'карамельный сироп', 'лёд'],
 'Холодный фраппе на овсяном молоке, идеально для летнего обеда.',
 ARRAY['https://images.unsplash.com/photo-1470337458703-46ad1756a187?w=900&auto=format&fit=crop'], 'available', NULL),

-- семейные и корпоративные позиции
('Chef at Home', 'Сет «Семейный ужин» (4 перс.)', 'Сеты', 'Европейская', 68.00, 25, 2200, 'Сет на 4 персоны', 'mild', 'SET-CHEF-44',
 ARRAY['куриная грудка сувид', 'запечённые овощи', 'картофельное пюре', 'салат табуле'],
 'Набор для семейного ужина: горячее, гарнир, салат и соус айоли.',
 ARRAY['https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=900&auto=format&fit=crop'], 'available', NULL),
('Urban Vegan', 'Паста с песто из базилика и кешью', 'Горячее', 'Веган', 19.30, 13, 560, 'Индивидуальная порция', 'none', 'PASTA-VEG-21',
 ARRAY['спагетти', 'базилик', 'кешью', 'оливковое масло', 'нут'],
 'Полностью растительная паста с кремовым песто из кешью и свежим базиликом.',
 ARRAY['https://images.unsplash.com/photo-1528736235302-52922df5c122?w=900&auto=format&fit=crop'], 'available', NULL);

-- Контрольная выборка
SELECT restaurant_name, dish_name, category, price
FROM menu_items
WHERE restaurant_name IN ('Avocado Cafe', 'Sakura Street', 'Pizza Fino', 'Chef at Home')
ORDER BY restaurant_name;

