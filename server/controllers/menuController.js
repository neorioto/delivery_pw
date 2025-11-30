const MenuItem = require('../models/MenuItem');

class MenuController {
    normalizeImages(menuItem) {
        const slug = (menuItem.dish_name || `dish-${menuItem.id}`)
            .toString()
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9а-яё]+/gi, '-');
        const primaryImage = `/images/menu/${slug || `dish-${menuItem.id}`}.png`;

        try {
            if (menuItem.images) {
                let images = menuItem.images;
                if (typeof images === 'string') {
                    try {
                        images = JSON.parse(images);
                    } catch (_) {
                        images = [images];
                    }
                }
                if (Array.isArray(images) && images.length > 0) {
                    menuItem.images = images.map((img, index) => {
                        if (!img) {
                            return index === 0
                                ? primaryImage
                                : `/images/menu/${slug}-${index + 1}.png`;
                        }
                        if (img.startsWith('http') || img.startsWith('/images/')) {
                            return img;
                        }
                        return `/images/menu/${img}`;
                    });
                } else {
                    menuItem.images = [primaryImage];
                }
            } else {
                menuItem.images = [primaryImage];
            }
        } catch (error) {
            console.error(`Ошибка обработки изображений для блюда ${menuItem.id}:`, error);
            menuItem.images = [primaryImage];
        }

        return menuItem;
    }

    async getMenu(req, res) {
        try {
            const filters = {
                restaurant: req.query.restaurant,
                category: req.query.category,
                minPrice: req.query.minPrice,
                maxPrice: req.query.maxPrice,
                cuisine: req.query.cuisine,
                spiceLevel: req.query.spiceLevel,
                sortBy: req.query.sortBy
            };

            const dishes = await MenuItem.findAll(filters);
            const normalized = dishes.map(item => this.normalizeImages(item));
            res.json(normalized);
        } catch (error) {
            console.error('Ошибка получения блюд:', error);
            res.status(500).json({ error: 'Не удалось загрузить меню' });
        }
    }

    async getMenuItemById(req, res) {
        try {
            const { id } = req.params;
            const dish = await MenuItem.findById(id);

            if (!dish) {
                return res.status(404).json({ error: 'Блюдо не найдено' });
            }

            res.json(this.normalizeImages(dish));
        } catch (error) {
            console.error('Ошибка получения блюда:', error);
            res.status(500).json({ error: 'Не удалось загрузить блюдо' });
        }
    }

    async getRestaurants(req, res) {
        try {
            const restaurants = await MenuItem.getRestaurants();
            res.json(restaurants);
        } catch (error) {
            console.error('Ошибка получения ресторанов:', error);
            res.status(500).json({ error: 'Не удалось загрузить список ресторанов' });
        }
    }

    async createMenuItem(req, res) {
        try {
            if (!req.isAuthenticated() || (req.user.role_name !== 'manager' && req.user.role_name !== 'admin')) {
                return res.status(403).json({ error: 'Доступ запрещён' });
            }

            const dishData = {
                ...req.body,
                created_by: req.user.id
            };

            const dish = await MenuItem.create(dishData);
            res.status(201).json({ message: 'Блюдо добавлено в каталог', dish });
        } catch (error) {
            console.error('Ошибка создания блюда:', error);
            res.status(500).json({ error: 'Не удалось добавить блюдо' });
        }
    }

    async updateMenuItem(req, res) {
        try {
            if (!req.isAuthenticated() || (req.user.role_name !== 'manager' && req.user.role_name !== 'admin')) {
                return res.status(403).json({ error: 'Доступ запрещён' });
            }

            const { id } = req.params;
            const dish = await MenuItem.update(id, req.body);

            if (!dish) {
                return res.status(404).json({ error: 'Блюдо не найдено' });
            }

            res.json({ message: 'Карточка блюда обновлена', dish });
        } catch (error) {
            console.error('Ошибка обновления блюда:', error);
            res.status(500).json({ error: 'Не удалось обновить блюдо' });
        }
    }

    async deleteMenuItem(req, res) {
        try {
            if (!req.isAuthenticated() || (req.user.role_name !== 'manager' && req.user.role_name !== 'admin')) {
                return res.status(403).json({ error: 'Доступ запрещён' });
            }

            const { id } = req.params;
            const dish = await MenuItem.delete(id);

            if (!dish) {
                return res.status(404).json({ error: 'Блюдо не найдено' });
            }

            res.json({ message: 'Блюдо скрыто из каталога', dish });
        } catch (error) {
            console.error('Ошибка удаления блюда:', error);
            res.status(500).json({ error: 'Не удалось скрыть блюдо' });
        }
    }

    async getMenuStats(req, res) {
        try {
            const stats = await MenuItem.getStats();
            res.json(stats);
        } catch (error) {
            console.error('Ошибка получения статистики меню:', error);
            res.status(500).json({ error: 'Не удалось получить статистику меню' });
        }
    }
}

const controller = new MenuController();

// Привязываем методы к контексту для сохранения this
module.exports = {
    getMenu: controller.getMenu.bind(controller),
    getMenuItemById: controller.getMenuItemById.bind(controller),
    getRestaurants: controller.getRestaurants.bind(controller),
    createMenuItem: controller.createMenuItem.bind(controller),
    updateMenuItem: controller.updateMenuItem.bind(controller),
    deleteMenuItem: controller.deleteMenuItem.bind(controller),
    getMenuStats: controller.getMenuStats.bind(controller)
};
