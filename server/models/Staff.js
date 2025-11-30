const { query } = require('../config/database');

class Staff {
    static async getStaffList() {
        const result = await query(
            `SELECT 
                s.id,
                s.position,
                s.department,
                s.hire_date,
                s.photo_url,
                u.first_name,
                u.last_name,
                u.email,
                u.phone
             FROM staff s
             JOIN users u ON s.user_id = u.id
             ORDER BY s.department, s.position`
        );

        return result.rows;
    }

    static async getDepartmentsSummary() {
        const result = await query(
            `SELECT department, COUNT(*) AS staff_count
             FROM staff
             GROUP BY department
             ORDER BY department`
        );

        return result.rows;
    }
}

module.exports = Staff;

