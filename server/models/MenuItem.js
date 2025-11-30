const { query } = require('../config/database');

class MenuItem {
    static async findAll(filters = {}) {
        const {
            restaurant,
            category,
            minPrice,
            maxPrice,
            cuisine,
            spiceLevel,
            sortBy
        } = filters;

        let sql = `SELECT m.*,
                          (SELECT COUNT(*) 
                           FROM orders o 
                           WHERE o.menu_item_id = m.id AND o.status = 'completed') as orders_count
                   FROM menu_items m 
                   WHERE availability_status = $1`;
        const params = ['available'];
        let paramCount = 1;
        const conditions = [];

        if (restaurant && restaurant !== 'all') {
            paramCount++;
            conditions.push(`restaurant_name = $${paramCount}`);
            params.push(restaurant);
        }
        if (category && category !== 'all') {
            paramCount++;
            conditions.push(`category = $${paramCount}`);
            params.push(category);
        }
        if (cuisine && cuisine !== 'all') {
            paramCount++;
            conditions.push(`cuisine_type = $${paramCount}`);
            params.push(cuisine);
        }
        if (spiceLevel && spiceLevel !== 'all') {
            paramCount++;
            conditions.push(`spice_level = $${paramCount}`);
            params.push(spiceLevel);
        }
        if (minPrice) {
            paramCount++;
            conditions.push(`price >= $${paramCount}`);
            params.push(minPrice);
        }
        if (maxPrice) {
            paramCount++;
            conditions.push(`price <= $${paramCount}`);
            params.push(maxPrice);
        }

        if (conditions.length > 0) {
            sql += ' AND ' + conditions.join(' AND ');
        }

        switch (sortBy) {
            case 'price_asc':
                sql += ' ORDER BY price ASC';
                break;
            case 'price_desc':
                sql += ' ORDER BY price DESC';
                break;
            case 'prep_time':
                sql += ' ORDER BY prep_time_minutes ASC NULLS LAST';
                break;
            case 'popular':
                sql += ' ORDER BY orders_count DESC NULLS LAST';
                break;
            default:
                sql += ' ORDER BY created_at DESC';
        }

        const result = await query(sql, params);
        return result.rows;
    }

    static async findById(id) {
        const result = await query('SELECT * FROM menu_items WHERE id = $1', [id]);
        return result.rows[0];
    }

    static async getRestaurants() {
        const result = await query(
            `SELECT DISTINCT restaurant_name 
             FROM menu_items 
             WHERE availability_status = $1 
             ORDER BY restaurant_name`,
            ['available']
        );
        return result.rows.map(row => row.restaurant_name);
    }

    static async create(itemData) {
        const {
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
            availability_status = 'available',
            created_by
        } = itemData;

        const result = await query(
            `INSERT INTO menu_items (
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
            ) VALUES (
                $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15
            ) RETURNING *`,
            [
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
                Array.isArray(ingredients) ? ingredients : null,
                description,
                Array.isArray(images) ? images : null,
                availability_status,
                created_by || null
            ]
        );

        return result.rows[0];
    }

    static async update(id, itemData) {
        const {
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
            availability_status
        } = itemData;

        const result = await query(
            `UPDATE menu_items 
             SET restaurant_name = $1,
                 dish_name = $2,
                 category = $3,
                 cuisine_type = $4,
                 price = $5,
                 prep_time_minutes = $6,
                 calories = $7,
                 serving_type = $8,
                 spice_level = $9,
                 sku = $10,
                 ingredients = $11,
                 description = $12,
                 images = $13,
                 availability_status = $14
             WHERE id = $15
             RETURNING *`,
            [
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
                Array.isArray(ingredients) ? ingredients : null,
                description,
                Array.isArray(images) ? images : null,
                availability_status,
                id
            ]
        );

        return result.rows[0];
    }

    static async delete(id) {
        const result = await query(
            'UPDATE menu_items SET availability_status = $1 WHERE id = $2 RETURNING *',
            ['unlisted', id]
        );
        return result.rows[0];
    }

    static async getStats() {
        const totalItems = await query('SELECT COUNT(*) FROM menu_items WHERE availability_status = $1', ['available']);
        const totalValue = await query('SELECT COALESCE(SUM(price), 0) as total_value FROM menu_items WHERE availability_status = $1', ['available']);
        const avgPrice = await query('SELECT COALESCE(AVG(price), 0) as avg_price FROM menu_items WHERE availability_status = $1', ['available']);

        return {
            total: parseInt(totalItems.rows[0].count, 10),
            totalValue: parseFloat(totalValue.rows[0].total_value),
            avgPrice: parseFloat(avgPrice.rows[0].avg_price)
        };
    }

    static async searchByName(searchTerm) {
        const searchPattern = `%${searchTerm}%`;
        const result = await query(
            `SELECT * FROM menu_items 
             WHERE availability_status = 'available' 
             AND (
                 LOWER(dish_name) LIKE LOWER($1) OR 
                 LOWER(restaurant_name) LIKE LOWER($1)
             )
             ORDER BY restaurant_name, dish_name
             LIMIT 5`,
            [searchPattern]
        );
        return result.rows;
    }
}

module.exports = MenuItem;