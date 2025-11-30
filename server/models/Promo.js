const { query } = require('../config/database');

const WEEKS_PER_MONTH = 4.33;
const DEFAULT_DELIVERY_FEE = 5.5;

const PLAN_CONFIGS = {
    standard: {
        label: 'FoodExpress Free',
        baseDiscount: 5,
        subscriptionFee: 0,
        deliveryFee: 5.5,
        cateringCredit: 0
    },
    plus: {
        label: 'FoodExpress Plus',
        baseDiscount: 10,
        subscriptionFee: 19.99,
        deliveryFee: 0,
        cateringCredit: 10
    },
    corporate: {
        label: 'FoodExpress Corporate',
        baseDiscount: 12,
        subscriptionFee: 79,
        deliveryFee: 0,
        cateringCredit: 25
    }
};

class Promo {
    static async getActiveOffers() {
        const result = await query(
            `SELECT id, name, description, discount_percent, min_order_amount, valid_until, special_conditions
             FROM promo_offers
             WHERE is_active = true
             ORDER BY valid_until ASC NULLS LAST, discount_percent DESC`
        );
        return result.rows;
    }

    static async getOfferById(id) {
        if (!id) return null;
        const result = await query(
            `SELECT id, name, description, discount_percent, min_order_amount, valid_until, special_conditions
             FROM promo_offers
             WHERE id = $1`,
            [id]
        );
        return result.rows[0] || null;
    }

    static estimateSavings({ averageCheck, ordersPerWeek, planType = 'standard', teamSize = 1, includeCatering = false, offer = null }) {
        const config = PLAN_CONFIGS[planType] || PLAN_CONFIGS.standard;
        const monthlyOrders = Math.max(1, ordersPerWeek) * WEEKS_PER_MONTH;
        const baseCost = averageCheck * monthlyOrders;

        const discountPercent = offer?.discount_percent || config.baseDiscount;
        const discountValue = baseCost * (discountPercent / 100);

        const deliverySavingsPerOrder = Math.max(0, DEFAULT_DELIVERY_FEE - config.deliveryFee);
        const deliverySavings = deliverySavingsPerOrder * monthlyOrders;

        const cateringValue = includeCatering ? Math.max(1, teamSize) * config.cateringCredit : 0;
        const subscriptionCost = config.subscriptionFee;
        const totalSavings = discountValue + deliverySavings + cateringValue - subscriptionCost;
        const effectiveMonthlyCost = Math.max(0, baseCost - totalSavings);

        return {
            planType,
            planLabel: config.label,
            monthlyOrders: Math.round(monthlyOrders),
            baseCost,
            discountPercent,
            discountValue,
            deliverySavings,
            cateringValue,
            subscriptionCost,
            totalSavings,
            effectiveMonthlyCost,
            offerId: offer?.id || null,
            offerName: offer?.name || null
        };
    }

    static async createApplication({ userId, offerId, checkAmount, desiredDiscount, planType, comments }) {
        const result = await query(
            `INSERT INTO promo_applications (
                user_id,
                offer_id,
                check_amount,
                desired_discount,
                plan_type,
                comments,
                status
            ) VALUES ($1, $2, $3, $4, $5, $6, 'new')
            RETURNING *`,
            [
                userId,
                offerId || null,
                checkAmount,
                desiredDiscount,
                planType || 'standard',
                comments || null
            ]
        );

        return result.rows[0];
    }

    static async getUserApplications(userId) {
        const result = await query(
            `SELECT pa.*, po.name AS offer_name
             FROM promo_applications pa
             LEFT JOIN promo_offers po ON pa.offer_id = po.id
             WHERE pa.user_id = $1
             ORDER BY pa.created_at DESC`,
            [userId]
        );
        return result.rows;
    }

    static async getApplications(filters = {}) {
        const { status } = filters;
        const conditions = [];
        const params = [];

        if (status) {
            params.push(status);
            conditions.push(`pa.status = $${params.length}`);
        }

        let sql = `
            SELECT 
                pa.*,
                po.name AS offer_name,
                u.first_name,
                u.last_name,
                u.email,
                u.phone
            FROM promo_applications pa
            LEFT JOIN promo_offers po ON pa.offer_id = po.id
            LEFT JOIN users u ON pa.user_id = u.id
        `;

        if (conditions.length > 0) {
            sql += ` WHERE ${conditions.join(' AND ')}`;
        }

        sql += ' ORDER BY pa.created_at DESC';

        const result = await query(sql, params);
        return result.rows;
    }

    static async updateStatus(applicationId, status, managerId, managerComment) {
        const result = await query(
            `UPDATE promo_applications
             SET status = $1,
                 manager_comment = COALESCE($2, manager_comment)
             WHERE id = $3
             RETURNING *`,
            [status, managerComment || null, applicationId]
        );

        if (result.rows.length === 0) {
            return null;
        }

        await query(
            `INSERT INTO messages (chat_id, user_id, content, message_type)
             SELECT cp.chat_id, $1, $2, 'system'
             FROM chat_participants cp
             WHERE cp.user_id = (SELECT user_id FROM promo_applications WHERE id = $3)
             LIMIT 1`,
            [managerId, `Статус заявки на промо #${applicationId} изменён на ${status}`, applicationId]
        ).catch(() => {});

        return result.rows[0];
    }
}

module.exports = Promo;

